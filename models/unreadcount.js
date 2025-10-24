'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class UnreadCount extends Model {
    static associate(models) {
      // Define associations here
      UnreadCount.belongsTo(models.User, { foreignKey: 'userId' });
    }
  }
  UnreadCount.init({
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    chatId: {
      type: DataTypes.INTEGER, // This ID can refer to a User ID or a Group ID
      allowNull: false
    },
    chatType: {
      type: DataTypes.STRING, // 'individual' or 'group'
      allowNull: false
    },
    count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    }
  }, {
    sequelize,
    modelName: 'UnreadCount',
    indexes: [
      {
        unique: true,
        fields: ['userId', 'chatId', 'chatType']
      }
    ]
  });
  return UnreadCount;
};