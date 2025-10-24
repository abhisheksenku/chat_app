const User = require("../models/users");
const Contact = require("../models/contacts");
const {UnreadCount } = require('../models/association');
const { Op } = require("sequelize");
const sequelize = require('../utilities/sql');
const getOtherUser = (contact, currentUserId) => {
  return contact.requesterId === currentUserId
    ? contact.addressee
    : contact.requester;
};

const getFriends = async (req, res) => {
    try {
        const userId = req.user.id;
        const contacts = await Contact.findAll({
            where: {
                status: "accepted",
                [Op.or]: [{ requesterId: userId }, { addresseeId: userId }],
            },
            include: [
                {
                    model: User,
                    as: "requester",
                    attributes: ["id", "name", "email", "img", "isOnline", "status"],
                },
                {
                    model: User,
                    as: "addressee",
                    attributes: ["id", "name", "email", "img", "isOnline", "status"],
                },
            ],
        });

        // 1. Get the list of friend IDs
        const friendsList = contacts.map((contact) => {
            return getOtherUser(contact, userId);
        });
        const friendIds = friendsList.map(friend => friend.id);

        // 2. Fetch all unread counts for these friends in one query
        const unreadCounts = await UnreadCount.findAll({
            where: {
                userId: userId,
                chatType: 'individual',
                chatId: { [Op.in]: friendIds } // 'chatId' is the friend's ID
            },
            attributes: ['chatId', 'count']
        });

        // 3. Create a simple map for easy lookup
        const countMap = unreadCounts.reduce((map, item) => {
            map[item.chatId] = item.count;
            return map;
        }, {});

        // 4. Combine the friend data with their unread count
        const friendsWithCounts = friendsList.map(friend => {
            return {
                ...friend.toJSON(), // Convert friend object to plain JSON
                unreadCount: countMap[friend.id] || 0 // Add the count, defaulting to 0
            };
        });

        res.status(200).json({ friends: friendsWithCounts });

    } catch (error) {
        console.error("Error fetching friends:", error);
        res.status(500).json({ message: "Failed to fetch friends list." });
    }
};

const getReceivedRequests = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const contacts = await Contact.findAll({
      where: {
        status: "pending",
        addresseeId: currentUserId,
      },
      include: [
        {
          model: User,
          as: "requester",
          attributes: ["id", "name", "email", "img", "status"],
        },
      ],
    });
    const receivedRequests = contacts.map((contact) => ({
      ...contact.requester.toJSON(),
      Contact: { id: contact.id },
    }));
    // const receivedRequests = contacts.map(contact => contact.requester);
    // // const receivedRequests = contacts;
    res.status(200).json({ receivedRequests });
  } catch (error) {
    console.error("Error fetching received requests:", error);
    res.status(500).json({ message: "Failed to fetch received requests." });
  }
};

const getSentRequests = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const contacts = await Contact.findAll({
      where: {
        status: "pending",
        requesterId: currentUserId,
      },
      include: [
        {
          model: User,
          as: "addressee",
          attributes: ["id", "name", "email", "img", "status"],
        },
      ],
    });
    // const sentRequests = contacts.map((contact) => contact.addressee);
    const sentRequests = contacts.map((contact) => ({
      ...contact.addressee.toJSON(),
      Contact: { id: contact.id },
    }));
    res.status(200).json({ sentRequests });
  } catch (error) {
    console.error("Error while fetching sent requests:", error);
    res.status(500).json({ message: "An internal server error occurred" });
  }
};

const getBlockedUsers = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const contacts = await Contact.findAll({
      where: {
        status: "blocked",
        requesterId: currentUserId,
      },
      include: [
        {
          model: User,
          as: "addressee",
          attributes: ["id", "name", "email", "img", "status"],
        },
      ],
    });
    const blockedUsers = contacts.map((contact) => contact.addressee);
    res.status(200).json({ blockedUsers });
  } catch (error) {
    console.error("Error while fetching blocked users:", error);
    res.status(500).json({ message: "An internal server error occurred" });
  }
};

const getAvailableUsers = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const contacts = await Contact.findAll({
      where: {
        [Op.or]: [
          { requesterId: currentUserId },
          { addresseeId: currentUserId },
        ],
      },
      attributes: ["requesterId", "addresseeId"],
    });
    const relatedUserIds = contacts.flatMap((contact) => [
      contact.requesterId,
      contact.addresseeId,
    ]);
    const exclusionList = [...new Set([currentUserId, ...relatedUserIds])];
    const availableUsers = await User.findAll({
      where: {
        id: {
          [Op.notIn]: exclusionList,
        },
      },
      attributes: ["id", "name", "email", "img"],
    });
    res.status(200).json({ availableUsers });
  } catch (error) {
    console.error("Error while fetching available users:", error);
    res.status(500).json({ message: "An internal server error occurred" });
  }
};
const sendFriendRequest = async (req, res) => {
    try {
        const requesterId = req.user.id;
        const addresseeId = parseInt(req.params.userId, 10);

        // --- All your existing validation logic ---
        if (requesterId === addresseeId) {
            return res.status(400).json({
                message: "You cannot send a friend request to yourself",
            });
        }
        const addressee = await User.findByPk(addresseeId);
        if (!addressee) {
            return res.status(400).json({
                message: "The user you are trying to add does not exist",
            });
        }
        const existingContact = await Contact.findOne({
            where: {
                [Op.or]: [
                    { requesterId, addresseeId },
                    { requesterId: addresseeId, addresseeId: requesterId },
                ],
            },
        });
        if (existingContact) {
            if (existingContact.status === "accepted") {
                return res.status(409).json({
                    message: "You are already friends with this user",
                });
            }
            return res.status(409).json({
                message: "A friend request already exists between you and this user",
            });
        }
        // --- End of validation ---

        const newRequest = await Contact.create({
            requesterId,
            addresseeId,
            status: 'pending' // Make sure this matches your model
        });

        // --- START OF NEW WEBSOCKET LOGIC ---
        
        // 1. Get the 'io' object from the app
        const io = req.app.get('io');

        // 2. Get the sender's details to send in the notification
        const sender = await User.findByPk(requesterId, {
            attributes: ['id', 'name']
        });
        
        // 3. Define the recipient's private room
        const recipientRoom = `user-${addresseeId}`;

        // 4. Emit the event ONLY to that user's private room
        io.to(recipientRoom).emit('newFriendRequest', {
            id: newRequest.id, // The ID of the new contact/request record
            senderId: sender.id,
            senderName: sender.name
        });
        
        // --- END OF NEW WEBSOCKET LOGIC ---

        res.status(201).json({
            message: "Friend request sent successfully.",
            request: newRequest,
        });
    } catch (error) {
        console.error("Error sending friend request:", error);
        res.status(500).json({ message: "An internal server error occurred." });
    }
};
const updateFriendRequest = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const requestId = parseInt(req.params.requestId, 10);
    const { action } = req.body; // Expecting 'accept' or 'decline'

    if (!["accept", "decline"].includes(action)) {
      return res
        .status(400)
        .json({ message: "Invalid action. Must be 'accept' or 'decline'." });
    }
    const request = await Contact.findByPk(requestId);
    if (!request) {
      return res.status(404).json({ message: "Friend request not found." });
    }
    if (request.addresseeId !== currentUserId) {
      return res.status(403).json({
        message: "You are not authorized to respond to this request.",
      });
    }
    if (request.status !== "pending") {
      return res
        .status(409)
        .json({ message: "This request has already been responded to." });
    }

    if (action === "accept") {
      request.status = "accepted";
      await request.save();

      // --- START OF NEW WEBSOCKET LOGIC ---
      const io = req.app.get("io");

      // 1. Get details of the new friend (the person who just accepted)
      const newFriend = await User.findByPk(currentUserId, {
        attributes: ["id", "name", "email", "img"], // Match attributes from your getFriends
      });

      // 2. Notify the ORIGINAL SENDER that they have a new friend
      const senderRoom = `user-${request.requesterId}`;
      io.to(senderRoom).emit("friendRequestAccepted", {
        message: `You are now friends with ${newFriend.name}`,
        newFriend: newFriend.toJSON(), // .toJSON() sends a clean object
      });

      // 3. Get details of the ORIGINAL SENDER
      const originalSender = await User.findByPk(request.requesterId, {
        attributes: ["id", "name", "email", "img"], // Match attributes
      });

      // 4. Notify the ACCEPTOR (yourself) that they have a new friend
      //    This makes your own UI update without a reload
      const acceptorRoom = `user-${currentUserId}`;
      io.to(acceptorRoom).emit("newFriendAdded", {
        message: `You are now friends with ${originalSender.name}`,
        newFriend: originalSender.toJSON(),
      });
      // --- END OF NEW WEBSOCKET LOGIC ---

      return res
        .status(200)
        .json({ message: "Friend request accepted.", contact: request });
    } else {
      // action === 'decline'
      await request.destroy();
      return res.status(200).json({ message: "Friend request declined." });
    }
  } catch (error) {
    console.error("Error updating friend request:", error);
    res.status(500).json({ message: "An internal server error occurred." });
  }
};
const removeFriend = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const friendId = parseInt(req.params.userId, 10);
    const friendship = await Contact.findOne({
      where: {
        status: "accepted",
        [Op.or]: [
          { requesterId: currentUserId, addresseeId: friendId },
          { requesterId: friendId, addresseeId: currentUserId },
        ],
      },
    });

    if (!friendship) {
      return res
        .status(404)
        .json({ message: "You are not friends with this user." });
    }
    await friendship.destroy();

    res.status(200).json({ message: "Friend removed successfully." });
  } catch (error) {
    console.error("Error removing friend:", error);
    res.status(500).json({ message: "An internal server error occurred." });
  }
};
const blockUser = async (req, res) => {
  try {
    const requesterId = req.user.id;
    const addresseeId = parseInt(req.params.userId, 10);

    if (requesterId === addresseeId) {
      return res.status(400).json({ message: "You cannot block yourself." });
    }

    const addressee = await User.findByPk(addresseeId);
    if (!addressee) {
      return res
        .status(404)
        .json({ message: "The user you are trying to block does not exist." });
    }
    const existingContact = await Contact.findOne({
      where: {
        [Op.or]: [
          { requesterId, addresseeId },
          { requesterId: addresseeId, addresseeId: requesterId },
        ],
      },
    });

    if (existingContact) {
      if (
        existingContact.requesterId === requesterId &&
        existingContact.status === "blocked"
      ) {
        return res.status(200).json({ message: "User is already blocked." });
      }

      existingContact.requesterId = requesterId;
      existingContact.addresseeId = addresseeId;
      existingContact.status = "blocked";
      await existingContact.save();
      res.status(200).json({
        message: "User blocked successfully.",
        contact: existingContact,
      });
    } else {
      const newBlockedContact = await Contact.create({
        requesterId,
        addresseeId,
        status: "blocked",
      });
      res.status(201).json({
        message: "User blocked successfully.",
        contact: newBlockedContact,
      });
    }
  } catch (error) {
    console.error("Error blocking user:", error);
    res.status(500).json({ message: "An internal server error occurred." });
  }
};
const cancelRequest = async (req, res) => {
  try {
    const requesterId = req.user.id;
    const requestId = parseInt(req.params.requestId, 10);

    const request = await Contact.findOne({
      // Find by primary key and ensure the person cancelling is the one who sent it
      where: { id: requestId, requesterId: requesterId, status: "pending" },
    });

    if (!request) {
      return res
        .status(404)
        .json({
          message: "Request not found or you are not authorized to cancel it.",
        });
    }

    await request.destroy();
    res.status(200).json({ message: "Friend request cancelled." });
  } catch (error) {
    console.error("Error cancelling request:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};
const unblockUser = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const blockedUserId = parseInt(req.params.userId, 10);

    // Find the 'blocked' record initiated by the current user
    const contact = await Contact.findOne({
      where: {
        requesterId: currentUserId,
        addresseeId: blockedUserId,
        status: "blocked",
      },
    });

    if (!contact) {
      return res
        .status(404)
        .json({ message: "Blocked relationship not found." });
    }

    // --- START: REWRITTEN LOGIC ---

    // Instead of destroying the record, we revert its status.
    // We assume that unblocking restores the friendship.
    // This prevents the destructive loss of a prior friendship.
    contact.status = "accepted";
    await contact.save();
    res
      .status(200)
      .json({ message: "User unblocked successfully. You are friends again." });

    // --- END: REWRITTEN LOGIC ---
  } catch (error) {
    console.error("Error unblocking user:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

module.exports = {
  getFriends,
  getReceivedRequests,
  getSentRequests,
  getBlockedUsers,
  getAvailableUsers,
  sendFriendRequest,
  updateFriendRequest,
  removeFriend,
  blockUser,
  cancelRequest,
  unblockUser,
};
