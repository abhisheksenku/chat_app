const { DataTypes } = require("sequelize");
const sequelize = require("../utilities/sql");

const Message = sequelize.define('Message', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  type: {
    type: DataTypes.ENUM('text', 'image', 'file', 'link'),
    defaultValue: 'text',
  },
  content: {
    type: DataTypes.JSON, // For storing file URL, metadata, etc.
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('sent', 'delivered', 'read'),
    defaultValue: 'sent',
    allowNull: false,
  },
  // Foreign key for replies, creating a self-referencing relationship
  parentMessageId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'Messages', // table name
      key: 'id'
    },
    onDelete: 'SET NULL' // If parent is deleted, replies don't get deleted
  }
}, {
  timestamps: true,
});

module.exports = Message;