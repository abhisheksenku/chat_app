const { DataTypes } = require('sequelize');
const sequelize = require('../utilities/sql');

const Contact = sequelize.define('Contact', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  status: {
    type: DataTypes.ENUM('pending', 'accepted', 'blocked'),
    allowNull: false,
    defaultValue: 'pending',
  },
  // The 'requesterId' and 'addresseeId' will be added via associations
}, {
  timestamps: true,
  indexes: [
    {
      // Ensures that a user pair can only exist once
      unique: true,
      fields: ['requesterId', 'addresseeId']
    }
  ]
});

module.exports = Contact;
