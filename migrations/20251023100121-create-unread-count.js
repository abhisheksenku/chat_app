'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('UnreadCounts', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      userId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Users', // Make sure this is your actual Users table name
          key: 'id'
        },
        onDelete: 'CASCADE'
      },
      chatId: {
        type: Sequelize.INTEGER,
        allowNull: false
      },
      chatType: {
        type: Sequelize.STRING, // 'individual' or 'group'
        allowNull: false
      },
      count: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });

    // Add a unique index to prevent duplicate rows
    await queryInterface.addIndex('UnreadCounts', ['userId', 'chatId', 'chatType'], {
      unique: true,
      name: 'user_chat_unique_idx'
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('UnreadCounts');
  }
};