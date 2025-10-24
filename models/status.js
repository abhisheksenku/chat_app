// Import the necessary components from the Sequelize library.
const { DataTypes } = require("sequelize");
// Import the configured Sequelize instance from your utilities file.
const sequelize = require("../utilities/sql");

// Define a new model, which will create a 'Statuses' table in the database.
// This table will store temporary status updates from users, like stories.
const Status = sequelize.define(
  "Status", // The name of the model. Sequelize will pluralize this to 'Statuses'.
  {
    // Define the columns (attributes) of the 'Statuses' table.

    // 'id': A unique identifier for each individual status update.
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false, // This field cannot be empty.
    },

    // 'type': Specifies whether the status is text-based or an image.
    type: {
      type: DataTypes.ENUM("text", "image"), // The value must be one of these two options.
      allowNull: false,
    },

    // 'content': The actual content of the status update.
    content: {
      type: DataTypes.TEXT, // Using TEXT to accommodate longer text statuses or a URL for an image.
      allowNull: false,
    },

    // 'expiresAt': The timestamp for when this status should automatically expire.
    expiresAt: {
      type: DataTypes.DATE, // Stores a full date and time.
      allowNull: false, // An expiration time is required for every status.
    },

    // NOTE: A 'userId' foreign key will be added automatically by Sequelize
    // when you define the association linking a Status back to the User who posted it.
  },
  {
    // Model options.

    // 'timestamps': Automatically adds 'createdAt' and 'updatedAt' columns.
    // 'createdAt' will store when the status was posted.
    timestamps: true,
  }
);

// Export the Status model for use in other parts of the application.
module.exports = Status;
