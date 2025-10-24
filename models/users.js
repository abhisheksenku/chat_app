const { DataTypes } = require("sequelize");
const sequelize = require("../utilities/sql");

const User = sequelize.define(
  "User",
  {
    // ... (id, name, email, phone, password, img, isOnline, about fields remain the same)
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    phone: {
      type: DataTypes.STRING(15),
      allowNull: false,
    },
    password: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    img: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: "https://placehold.co/50x50/cccccc/ffffff?text=U",
    },
    isOnline: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    about: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    status: {
      type: DataTypes.ENUM("Online", "Offline"),
      defaultValue: "Offline",
    },
    resetToken: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    resetTokenExpiry: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = User;
