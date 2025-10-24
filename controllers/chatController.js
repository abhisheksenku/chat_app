const User = require("../models/users");

const Message = require("../models/messages");

const MessageReaction = require("../models/messageReactions");

const HiddenMessage = require("../models/hiddenMessages");
const { Op } = require("sequelize");

const getConversation = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const otherUserId = parseInt(req.params.userId, 10);
    const { before, since } = req.query;

    // --- START OF FIX ---

    // 1. Get the list of all message IDs this user has hidden.
    const hiddenMessages = await HiddenMessage.findAll({
      where: { userId: currentUserId },
      attributes: ["messageId"], // We only need the ID
    });
    const hiddenMessageIds = hiddenMessages.map((h) => h.messageId);

    // --- END OF FIX ---

    const whereClause = {
      [Op.or]: [
        { senderId: currentUserId, receiverId: otherUserId },
        { senderId: otherUserId, receiverId: currentUserId },
      ],
      // --- START OF FIX ---
      // 2. Add the filter to exclude the hidden message IDs.
      id: { [Op.notIn]: hiddenMessageIds },
      // --- END OF FIX ---
    };

    // This logic remains the same, but it now correctly combines with the filter
    if (before) {
      whereClause.id[Op.lt] = parseInt(before, 10);
    }
    if (since) {
      whereClause.id[Op.gt] = parseInt(since, 10);
    }

    const messages = await Message.findAll({
      where: whereClause,
      order: [["createdAt", "DESC"]],
      limit: 20,
      include: [
        { model: User, as: "sender", attributes: ["id", "name", "img"] },
        {
          model: MessageReaction,
          include: [{ model: User, attributes: ["id", "name"] }], // Get the user who reacted
        },
      ],
    });

    res.status(200).json(messages.reverse());
  } catch (error) {
    console.error("Error fetching conversation:", error);
    res.status(500).json({ message: "An internal server error occurred." });
  }
};

const sendMessage = async (req, res) => {
  try {
    const senderId = req.user.id;
    // Get receiverId from BODY
    const { receiverId, message, type = "text", content = null } = req.body;

    if (!receiverId) {
      return res.status(400).json({ message: "Receiver ID is required." });
    }
    if (!message && type === "text") {
      return res
        .status(400)
        .json({ message: "Message content cannot be empty." });
    }

    const newMessage = await Message.create({
      senderId,
      receiverId: parseInt(receiverId, 10),
      message,
      type,
      content,
    });

    // Frontend expects the new message object directly
    res.status(201).json(newMessage);
  } catch (error) {
    console.error("Error sending message:", error);
    res.status(500).json({ message: "An internal server error occurred." });
  }
};
const markMessagesAsRead = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const { messageIds } = req.body;

    // 1. Validation: Ensure messageIds is a non-empty array
    if (!Array.isArray(messageIds) || messageIds.length === 0) {
      return res
        .status(400)
        .json({ message: "An array of messageIds is required." });
    }

    // 2. Update the status of the specified messages to 'read'
    // This query includes a crucial security check: it will only update messages
    // where the authenticated user is the receiver.
    const [updateCount] = await Message.update(
      { status: "read" },
      {
        where: {
          id: { [Op.in]: messageIds },
          receiverId: currentUserId, // Security: Can only mark messages sent TO you as read
          status: { [Op.ne]: "read" }, // Optimization: Only update messages that aren't already read
        },
      }
    );

    res.status(200).json({
      message: "Messages marked as read successfully.",
      updatedCount: updateCount,
    });
  } catch (error) {
    console.error("Error marking messages as read:", error);
    res.status(500).json({ message: "An internal server error occurred." });
  }
};
const editMessage = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const messageId = parseInt(req.params.messageId, 10);
    const { message: newMessageContent } = req.body;

    if (!newMessageContent || newMessageContent.trim() === "") {
      return res
        .status(400)
        .json({ message: "New message content cannot be empty." });
    }

    const message = await Message.findByPk(messageId);
    if (!message) {
      return res.status(404).json({ message: "Message not found." });
    }
    if (message.senderId !== currentUserId) {
      return res
        .status(403)
        .json({ message: "You are not authorized to edit this message." });
    }

    message.message = newMessageContent.trim();
    await message.save();

    // Return the updated message object directly
    res.status(200).json(message);
  } catch (error) {
    console.error("Error editing message:", error);
    res.status(500).json({ message: "An internal server error occurred." });
  }
};

const reactToMessage = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const messageId = parseInt(req.params.messageId, 10);
    const { reaction } = req.body;

    // 1. Validation: Ensure reaction content is provided
    if (!reaction || reaction.trim() === "") {
      return res.status(400).json({ message: "Reaction content is required." });
    }

    // 2. Find the message to ensure it exists and the user is part of the conversation
    const message = await Message.findByPk(messageId);
    if (!message) {
      return res.status(404).json({ message: "Message not found." });
    }

    // 3. Security Check: Ensure the user is either the sender or receiver
    if (
      message.senderId !== currentUserId &&
      message.receiverId !== currentUserId
    ) {
      return res
        .status(403)
        .json({ message: "You are not authorized to react to this message." });
    }

    // 4. Use findOrCreate to add the reaction if it doesn't exist, or find it if it does.
    // The unique index on the model ensures a user can't add the same reaction twice.
    const [reactionInstance, created] = await MessageReaction.findOrCreate({
      where: {
        messageId: messageId,
        userId: currentUserId,
        reaction: reaction.trim(),
      },
      defaults: {
        // This data is used only if a new record is created
        messageId: messageId,
        userId: currentUserId,
        reaction: reaction.trim(),
      },
    });

    // Determine the appropriate status code and message
    const statusCode = created ? 201 : 200;
    const responseMessage = created
      ? "Reaction added successfully."
      : "You have already added this reaction.";

    res
      .status(statusCode)
      .json({ message: responseMessage, reaction: reactionInstance });
  } catch (error) {
    console.error("Error adding reaction:", error);
    res.status(500).json({ message: "An internal server error occurred." });
  }
};
const removeReaction = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const messageId = parseInt(req.params.messageId, 10);
    const { reaction } = req.body;

    // 1. Validation: Ensure reaction content is provided
    if (!reaction || reaction.trim() === "") {
      return res
        .status(400)
        .json({ message: "Reaction content is required to remove it." });
    }

    // 2. Find the specific reaction to delete
    const reactionInstance = await MessageReaction.findOne({
      where: {
        messageId: messageId,
        userId: currentUserId, // Security: Only find reactions made by the current user
        reaction: reaction.trim(),
      },
    });

    // 3. Handle case where the reaction does not exist
    if (!reactionInstance) {
      return res.status(404).json({ message: "Reaction not found." });
    }

    // 4. Permanently delete the reaction record
    await reactionInstance.destroy();

    res.status(200).json({ message: "Reaction removed successfully." });
  } catch (error) {
    console.error("Error removing reaction:", error);
    res.status(500).json({ message: "An internal server error occurred." });
  }
};
// const deleteMessageForMe = async (req, res) => {
//   try {
//     const currentUserId = req.user.id;
//     const messageId = parseInt(req.params.messageId, 10);

//     // 1. Find the message to ensure the user is part of the conversation
//     const message = await Message.findByPk(messageId);
//     if (!message) {
//       return res.status(404).json({ message: "Message not found." });
//     }

//     // 2. Security Check: User must be the sender or receiver
//     if (message.senderId !== currentUserId && message.receiverId !== currentUserId) {
//       return res.status(403).json({ message: "You are not authorized to hide this message." });
//     }

//     // 3. Use findOrCreate to hide the message if it's not already hidden for this user
//     const [hiddenMessage, created] = await HiddenMessage.findOrCreate({
//       where: {
//         userId: currentUserId,
//         messageId: messageId,
//       },
//       defaults: {
//         userId: currentUserId,
//         messageId: messageId,
//       }
//     });

//     if (created) {
//       res.status(200).json({ message: "Message hidden successfully." });
//     } else {
//       res.status(200).json({ message: "Message is already hidden." });
//     }

//   } catch (error) {
//     console.error("Error hiding message:", error);
//     res.status(500).json({ message: "An internal server error occurred." });
//   }
// };
// const deleteMessageForEveryone = async (req, res) => {
//   try {
//     const currentUserId = req.user.id;
//     const messageId = parseInt(req.params.messageId, 10);

//     // 1. Find the message to ensure it exists
//     const message = await Message.findByPk(messageId);
//     if (!message) {
//       return res.status(404).json({ message: "Message not found." });
//     }

//     // 2. Security Check: Only the original sender can delete the message for everyone
//     if (message.senderId !== currentUserId) {
//       return res.status(403).json({ message: "You are not authorized to delete this message for everyone." });
//     }

//     // 3. Permanently delete the message from the database
//     await message.destroy();

//     res.status(200).json({ message: "Message deleted successfully for everyone." });

//   } catch (error) {
//     console.error("Error deleting message for everyone:", error);
//     res.status(500).json({ message: "An internal server error occurred." });
//   }
// };
const deleteMessage = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const messageId = parseInt(req.params.messageId, 10);
    // Read the boolean flag from the query string
    const forEveryone = req.query.forEveryone === "true";

    const message = await Message.findByPk(messageId);
    if (!message) {
      return res.status(404).json({ message: "Message not found." });
    }

    if (forEveryone) {
      // Logic for "Delete for Everyone"
      if (message.senderId !== currentUserId) {
        return res
          .status(403)
          .json({
            message: "You can only delete your own messages for everyone.",
          });
      }
      await message.destroy();
      return res.status(200).json({ message: "Message deleted for everyone." });
    } else {
      // Logic for "Delete for Me" (hiding the message)
      if (
        message.senderId !== currentUserId &&
        message.receiverId !== currentUserId
      ) {
        return res
          .status(403)
          .json({ message: "You are not part of this conversation." });
      }
      await HiddenMessage.findOrCreate({
        where: { userId: currentUserId, messageId: messageId },
      });
      return res.status(200).json({ message: "Message hidden for you." });
    }
  } catch (error) {
    console.error("Error deleting message:", error);
    res.status(500).json({ message: "An internal server error occurred." });
  }
};
module.exports = {
  getConversation,
  sendMessage,
  markMessagesAsRead,
  editMessage,
  reactToMessage,
  removeReaction,
  deleteMessage,
};
