/**
 * This file defines all the relationships (associations) between the Sequelize models.
 * Establishing these associations is crucial as it allows Sequelize to automatically
 * handle foreign keys and provides powerful methods for querying related data.
 */

// Import all models
const { DataTypes } = require('sequelize');
const sequelize = require('../utilities/sql');
const User = require('../models/users');
const Group = require('../models/groups');
const GroupMember = require('../models/groupMembers');
const Message = require('../models/messages');
const GroupMessage = require('../models/groupMessages');
const MessageReaction = require('../models/messageReactions');
const GroupMessageReaction = require('../models/groupMessageReactions');
const HiddenMessage = require('../models/hiddenMessages');
const HiddenGroupMessage = require('../models/hiddenGroupMessages');
const Contact = require('../models/contacts');
const Status = require("../models/status");
const UnreadCountModel = require('../models/unreadcount');
const UnreadCount = UnreadCountModel(sequelize, DataTypes);


// ------------------ 2. Define Associations ------------------

// --- User Associations ---

// User <-> Message (One-on-One Chat)
// A User has two distinct roles with a Message: sender and receiver.
User.hasMany(Message, { foreignKey: "senderId", as: "sentMessages" });
User.hasMany(Message, { foreignKey: "receiverId", as: "receivedMessages" });
Message.belongsTo(User, { foreignKey: "senderId", as: "sender" });
Message.belongsTo(User, { foreignKey: "receiverId", as: "receiver" });

// User <-> Group (Creator: One-to-Many)
// This defines the user who created the group.
User.hasMany(Group, { foreignKey: "createdBy", as: "createdGroups" });
Group.belongsTo(User, { foreignKey: "createdBy", as: "creator" });

// User <-> Group (Membership: Many-to-Many)
// This defines which users are members of which groups, using GroupMember as the bridge.
User.belongsToMany(Group, {
  through: GroupMember,
  foreignKey: "userId",
  as: "groups",
});
Group.belongsToMany(User, {
  through: GroupMember,
  foreignKey: "groupId",
  as: "members",
});

// User <-> GroupMessage (Sender)
// Defines the user who sent a message within a group.
User.hasMany(GroupMessage, {
  foreignKey: "senderId",
  as: "sentGroupMessages",
});
GroupMessage.belongsTo(User, { foreignKey: "senderId", as: "sender" });

// User <-> One-on-One Message Reactions
User.hasMany(MessageReaction, { foreignKey: "userId" });
MessageReaction.belongsTo(User, { foreignKey: "userId" });

// User <-> Group Message Reactions
User.hasMany(GroupMessageReaction, { foreignKey: "userId" });
GroupMessageReaction.belongsTo(User, { foreignKey: "userId" });

// User <-> Hidden One-on-One Messages (Many-to-Many)
User.belongsToMany(Message, {
  through: HiddenMessage,
  foreignKey: "userId",
  otherKey: "messageId", // Corrected from foreignKey
  as: "hiddenMessages",
});
Message.belongsToMany(User, {
  through: HiddenMessage,
  foreignKey: "messageId",
  otherKey: "userId", // Corrected from foreignKey
  as: "hidingUsers",
});

// User <-> Hidden Group Messages (Many-to-Many)
User.belongsToMany(GroupMessage, {
  through: HiddenGroupMessage,
  foreignKey: "userId",
  otherKey: "groupMessageId", // Corrected from foreignKey
  as: "hiddenGroupMessages",
});
GroupMessage.belongsToMany(User, {
  through: HiddenGroupMessage,
  foreignKey: "groupMessageId",
  otherKey: "userId", // Corrected from foreignKey
  as: "hidingUsersOfGroupMessage",
});

// User <-> Contact (Friendship)
User.hasMany(Contact, { foreignKey: "requesterId", as: "sentContactRequests" });
User.hasMany(Contact, {
  foreignKey: "addresseeId",
  as: "receivedContactRequests",
});
Contact.belongsTo(User, { foreignKey: "requesterId", as: "requester" });
Contact.belongsTo(User, { foreignKey: "addresseeId", as: "addressee" });

// User <-> Status
// A User can post many status updates.
User.hasMany(Status, { foreignKey: "userId" });
Status.belongsTo(User, { foreignKey: "userId" });

// --- Group Associations ---

// Group <-> GroupMessage
// A Group can contain many messages.
Group.hasMany(GroupMessage, { foreignKey: "groupId" });
GroupMessage.belongsTo(Group, { foreignKey: "groupId" });

// --- Message Associations ---

// Message <-> Replies (Self-referencing)
Message.hasMany(Message, { foreignKey: "parentMessageId", as: "replies" });
Message.belongsTo(Message, {
  foreignKey: "parentMessageId",
  as: "parentMessage",
});

// Message <-> Reactions
Message.hasMany(MessageReaction, { foreignKey: "messageId" });
MessageReaction.belongsTo(Message, { foreignKey: "messageId" });

// --- GroupMessage Associations ---

// GroupMessage <-> Replies (Self-referencing)
GroupMessage.hasMany(GroupMessage, {
  foreignKey: "parentMessageId",
  as: "replies",
});
GroupMessage.belongsTo(GroupMessage, {
  foreignKey: "parentMessageId",
  as: "parentMessage",
});

// GroupMessage <-> Reactions
GroupMessage.hasMany(GroupMessageReaction, { foreignKey: "groupMessageId" });
GroupMessageReaction.belongsTo(GroupMessage, {
  foreignKey: "groupMessageId",
});

User.hasMany(GroupMember, {
  foreignKey: 'userId'
});
GroupMember.belongsTo(User, {
  foreignKey: 'userId'
});
Group.hasMany(GroupMember, {
  foreignKey: 'groupId'
});
GroupMember.belongsTo(Group, {
  foreignKey: 'groupId'
});
// ------------------ 3. Export All Models ------------------
// Exporting the models after defining associations ensures they are
// correctly linked throughout the application.
module.exports = {
  User,
  Message,
  MessageReaction,
  HiddenMessage,
  Group,
  GroupMember,
  GroupMessage,
  GroupMessageReaction,
  HiddenGroupMessage,
  Contact,
  Status, // Added Status model to exports
  UnreadCount
};
