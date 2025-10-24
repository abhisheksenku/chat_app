const { DataTypes } = require('sequelize');
const sequelize = require('../utilities/sql');

// This model links a user to a one-on-one message they want to hide
const HiddenMessage = sequelize.define('HiddenMessage', {
  // Composite primary key will be defined in associations
}, { timestamps: false });

module.exports = HiddenMessage;