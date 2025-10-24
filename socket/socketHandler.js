// In socket/socketHandler.js

// Make sure this path is correct for your project structure
// This is the corrected, complete import
const {
  GroupMember,
  Message,
  GroupMessage,
  MessageReaction,
  GroupMessageReaction,
  HiddenMessage,
  HiddenGroupMessage,
  UnreadCount,
} = require("../models/association");
const { Op } = require("sequelize");
const userSocketMap = new Map();
function initializeSocket(io) {
  // This is the main listener for ALL new connections.
  io.on("connection", (socket) => {
    const userId = socket.user.id;
    // --- ALL LOGIC FOR A SINGLE CONNECTED USER GOES INSIDE HERE ---

    console.log(
      `User connected: ID ${socket.user.id}, Socket ID: ${socket.id}`
    );
    if (!userSocketMap.has(userId)) {
      // If this is their FIRST connection, set up their entry
      userSocketMap.set(userId, new Set());
      // Tell everyone else this user is now online
      socket.broadcast.emit("userOnline", { userId });
    }
    userSocketMap.get(userId).add(socket.id);

    // 1. Join a private room based on user ID
    const privateRoom = `user-${socket.user.id}`;
    socket.join(privateRoom);
    console.log(
      `User ${socket.user.id} joined their private room: ${privateRoom}`
    );

    // 2. Listen for when this specific client wants to join a group room
    socket.on("joinGroup", async ({ groupId }) => {
      try {
        // SECURITY CHECK: Verify the user is actually a member of this group
        const isMember = await GroupMember.findOne({
          where: {
            userId: socket.user.id,
            groupId: groupId,
          },
        });

        if (isMember) {
          const groupRoom = `group-${groupId}`;
          socket.join(groupRoom);
          console.log(`User ${socket.user.id} joined group room: ${groupRoom}`);
        } else {
          console.log(
            `Attempt by user ${socket.user.id} to join unauthorized group ${groupId}`
          );
        }
      } catch (error) {
        console.error("Error joining group room:", error);
      }
    });

    // 3. Listen for when this specific client leaves a group room
    socket.on("leaveGroup", ({ groupId }) => {
      const groupRoom = `group-${groupId}`;
      socket.leave(groupRoom);
      console.log(`User ${socket.user.id} left group room: ${groupRoom}`);
    });
    socket.on("sendMessage", async (payload, callback) => {
      try {
        const senderId = socket.user.id;
        let newMessage;

        if (payload.groupId) {
          // --- Handle Group Message ---
          newMessage = await GroupMessage.create({
            senderId,
            groupId: payload.groupId,
            message: payload.message,
            type: payload.type || "text",
          });

          const groupRoom = `group-${payload.groupId}`;
          socket.to(groupRoom).emit("newMessage", newMessage);

          const members = await GroupMember.findAll({
            where: { groupId: payload.groupId, userId: { [Op.ne]: senderId } },
          });

          for (const member of members) {
            // --- THIS IS THE FIX ---
            // ONLY add a count if the user is NOT online
            // (We check our userSocketMap to see if they have any connections)
            if (!userSocketMap.has(member.userId)) {
              const [unread, created] = await UnreadCount.findOrCreate({
                where: {
                  userId: member.userId,
                  chatId: payload.groupId,
                  chatType: "group",
                },
                defaults: { count: 1 },
              });

              if (!created) {
                unread.count += 1;
                await unread.save();
              }

              io.to(`user-${member.userId}`).emit("unreadCountUpdate", {
                chatId: payload.groupId,
                newCount: unread.count,
              });
            }
            // --- END OF FIX ---
          }
        } else if (payload.receiverId) {
          // --- Handle One-to-One Message ---
          newMessage = await Message.create({
            senderId,
            receiverId: payload.receiverId,
            message: payload.message,
            type: payload.type || "text",
          });

          const receiverRoom = `user-${payload.receiverId}`;
          io.to(receiverRoom).emit("newMessage", newMessage);

          // --- THIS IS THE FIX ---
          // ONLY add a count if the user is NOT online
          if (!userSocketMap.has(payload.receiverId)) {
            const [unread, created] = await UnreadCount.findOrCreate({
              where: {
                userId: payload.receiverId,
                chatId: senderId,
                chatType: "individual",
              },
              defaults: { count: 1 },
            });

            if (!created) {
              unread.count += 1;
              await unread.save();
            }

            io.to(receiverRoom).emit("unreadCountUpdate", {
              chatId: senderId,
              newCount: unread.count,
            });
          }
          // --- END OF FIX ---
        }

        if (callback) {
          callback(newMessage);
        }
      } catch (error) {
        console.error("Error saving message:", error);
        if (callback) {
          callback({ error: "Failed to send message." });
        }
      }
    });
    // --- NEW: Listen for when a user edits a message ---
    socket.on("editMessage", async (payload) => {
      try {
        const { messageId, message, chatType } = payload;
        const currentUserId = socket.user.id;
        let messageToEdit;

        // 1. Find the correct message in the database
        if (chatType === "individual") {
          messageToEdit = await Message.findByPk(messageId);
        } else {
          messageToEdit = await GroupMessage.findByPk(messageId);
        }

        // 2. SECURITY CHECK: Make sure the editor is the original sender
        if (!messageToEdit || messageToEdit.senderId !== currentUserId) {
          // Silently fail or emit an error back to the sender
          console.log(
            `Unauthorized edit attempt by user ${currentUserId} on message ${messageId}`
          );
          return;
        }

        // 3. Update the message and save it
        messageToEdit.message = message;
        await messageToEdit.save();

        // 4. Broadcast the update to the correct room(s)
        if (chatType === "group") {
          const groupRoom = `group-${payload.groupId}`;
          io.to(groupRoom).emit("messageEdited", messageToEdit);
        } else {
          const senderRoom = `user-${currentUserId}`;
          const receiverRoom = `user-${payload.receiverId}`;
          // Send to both sender and receiver to keep their UIs in sync
          io.to(senderRoom)
            .to(receiverRoom)
            .emit("messageEdited", messageToEdit);
        }
      } catch (error) {
        console.error("Error editing message:", error);
      }
    });
    socket.on("addReaction", async (payload) => {
      try {
        const { messageId, reaction, chatType } = payload;
        const userId = socket.user.id;
        let newReaction;

        if (chatType === "individual") {
          // findOrCreate prevents duplicate reactions from the same user
          [newReaction] = await MessageReaction.findOrCreate({
            where: { messageId, userId, reaction },
            defaults: { messageId, userId, reaction },
          });
        } else {
          [newReaction] = await GroupMessageReaction.findOrCreate({
            where: { groupMessageId: messageId, userId, reaction },
            defaults: { groupMessageId: messageId, userId, reaction },
          });
        }

        // Prepare a full payload for the clients
        const reactionPayload = {
          messageId: messageId,
          reaction: newReaction.toJSON(), // Send the full reaction object
        };

        // Broadcast the change to the correct room
        if (chatType === "group") {
          const groupRoom = `group-${payload.groupId}`;
          io.to(groupRoom).emit("reactionAdded", reactionPayload);
        } else {
          io.to(`user-${userId}`)
            .to(`user-${payload.receiverId}`)
            .emit("reactionAdded", reactionPayload);
        }
      } catch (error) {
        console.error("Error adding reaction:", error);
      }
    });
    socket.on("removeReaction", async (payload) => {
      try {
        const { messageId, reaction, chatType } = payload;
        const userId = socket.user.id;

        if (chatType === "individual") {
          await MessageReaction.destroy({
            where: { messageId, userId, reaction },
          });
        } else {
          await GroupMessageReaction.destroy({
            where: { groupMessageId: messageId, userId, reaction },
          });
        }

        const reactionPayload = { messageId, reaction, userId };

        // Broadcast the removal to the correct room
        if (chatType === "group") {
          const groupRoom = `group-${payload.groupId}`;
          io.to(groupRoom).emit("reactionRemoved", reactionPayload);
        } else {
          io.to(`user-${userId}`)
            .to(`user-${payload.receiverId}`)
            .emit("reactionRemoved", reactionPayload);
        }
      } catch (error) {
        console.error("Error removing reaction:", error);
      }
    });
    socket.on("deleteMessage", async (payload) => {
      try {
        const { messageId, forEveryone, chatType } = payload;
        const userId = socket.user.id;
        let Model, HiddenModel, whereClause;

        if (chatType === "individual") {
          Model = Message;
          HiddenModel = HiddenMessage;
          whereClause = { id: messageId };
        } else {
          Model = GroupMessage;
          HiddenModel = HiddenGroupMessage;
          whereClause = { id: messageId };
        }

        if (forEveryone) {
          // --- Logic for "Delete for Everyone" ---
          const message = await Model.findOne({ where: whereClause });

          // SECURITY CHECK: Only the original sender can delete for everyone.
          if (message && message.senderId === userId) {
            await message.destroy(); // Hard delete from the database

            // Broadcast the deletion to the room
            const deletionPayload = { messageId, chatType };
            if (chatType === "group") {
              io.to(`group-${payload.groupId}`).emit(
                "messageDeleted",
                deletionPayload
              );
            } else {
              io.to(`user-${userId}`)
                .to(`user-${payload.receiverId}`)
                .emit("messageDeleted", deletionPayload);
            }
          }
        } else {
          // --- Logic for "Delete for Me" (Hiding) ---
          // This action only affects the user who initiated it, so no broadcast is needed.
          await HiddenModel.findOrCreate({
            where: {
              userId: userId,
              ...(chatType === "individual"
                ? { messageId: messageId }
                : { groupMessageId: messageId }),
            },
          });
        }
      } catch (error) {
        console.error("Error deleting message:", error);
      }
    });
    socket.on("markChatAsRead", async ({ chatId, chatType }) => {
      try {
        const currentUserId = socket.user.id;

        // --- 1. RESET THE UNREAD COUNT (THE FIX) ---
        // This finds the count. If it doesn't exist, it creates it.
        // This stops the "race condition" bug.
        const [unread, created] = await UnreadCount.findOrCreate({
          where: { userId: currentUserId, chatId: chatId, chatType: chatType },
          defaults: { count: 0 },
        });

        // If the count *was* greater than 0, set it to 0.
        if (!created && unread.count > 0) {
          unread.count = 0;
          await unread.save();
        }

        // ALWAYS tell the user's browser the count is 0.
        // This instantly removes the "stuck" counter.
        socket.emit("unreadCountUpdate", {
          chatId: chatId,
          newCount: 0,
        });

        // --- 2. SEND READ RECEIPTS (THE FIX) ---
        // This code now runs EVERY time, not just if the count was > 0.
        // This instantly sends the double tick.
        if (chatType === "individual") {
          const otherUserRoom = `user-${chatId}`;
          io.to(otherUserRoom).emit("messagesRead", {
            chatId: currentUserId, // For them, you are the 'chatId'
            readBy: currentUserId,
          });

          // Update the database (this part is fine)
          await Message.update(
            { status: "read" },
            {
              where: {
                senderId: chatId,
                receiverId: currentUserId,
                status: { [Op.ne]: "read" },
              },
            }
          );
        } else {
          // Group logic
          const groupRoom = `group-${chatId}`;
          socket.to(groupRoom).emit("messagesRead", {
            chatId: chatId,
            readBy: currentUserId,
          });
        }
      } catch (error) {
        console.error("Error marking chat as read:", error);
      }
    });
    socket.on("getOnlineUsers", (callback) => {
      const onlineIds = Array.from(userSocketMap.keys());
      callback(onlineIds);
    });
    // --- NEW: Listen for when a user starts typing ---
    socket.on("startTyping", ({ chatType, chatId, receiverId }) => {
      const userId = socket.user.id;
      // Get the user's name (ensure 'name' is on socket.user from your auth)
      const userName = socket.user.name || "Someone";

      if (chatType === "individual") {
        const receiverRoom = `user-${receiverId}`;
        // Broadcast to the other user's private room
        // For them, the 'chatId' is you (the sender)
        socket
          .to(receiverRoom)
          .emit("userIsTyping", { chatId: userId, userName });
      } else {
        const groupRoom = `group-${chatId}`;
        // Broadcast to the whole group (except you)
        socket.to(groupRoom).emit("userIsTyping", { chatId: chatId, userName });
      }
    });
    // --- NEW: Listen for when a user stops typing ---
    socket.on("stopTyping", ({ chatType, chatId, receiverId }) => {
      const userId = socket.user.id;
      const userName = socket.user.name || "Someone";

      if (chatType === "individual") {
        const receiverRoom = `user-${receiverId}`;
        socket
          .to(receiverRoom)
          .emit("userStoppedTyping", { chatId: userId, userName });
      } else {
        const groupRoom = `group-${chatId}`;
        socket
          .to(groupRoom)
          .emit("userStoppedTyping", { chatId: chatId, userName });
      }
    });
    // This listener is also specific to this one connection
    socket.on("disconnect", () => {
      console.log(`User disconnected: ID ${socket.user.id}`);
      const socketSet = userSocketMap.get(userId);
      if (socketSet) {
        socketSet.delete(socket.id); // Remove this one socket

        // If that was their LAST socket, they are truly offline
        if (socketSet.size === 0) {
          userSocketMap.delete(userId);
          // Tell everyone else this user is now offline
          io.emit("userOffline", { userId });
          console.log(`User ${userId} is now fully offline.`);
        }
      }
    });
  });
}

module.exports = initializeSocket;
