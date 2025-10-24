const { DataTypes } = require('sequelize');
const sequelize = require('../utilities/sql');

const MessageReaction = sequelize.define('MessageReaction', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  reaction: {
    type: DataTypes.STRING(50), // Can store an emoji or a text code like ':thumbsup:'
    allowNull: false,
  }
}, { 
  timestamps: true, // To know when the reaction was added/updated
  indexes: [
    {
      // A user can only have one type of reaction per message
      unique: true,
      fields: ['userId', 'messageId', 'reaction'] 
    }
  ]
});

module.exports = MessageReaction;