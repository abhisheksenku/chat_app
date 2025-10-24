const bcrypt = require("bcrypt");
const saltRounds = 10;
const User = require("../models/users");
const { Op } = require("sequelize");

const getProfile = async (req, res) => {
  try {
    const userId = req.user.id; //we get this from JWT middleware
    const user = await User.findByPk(userId, {
      attributes: { exclude: ["password"] },
    });
    if (!user) return res.status(404).json({ message: "User not found" });

    res.status(200).json({ userData: user });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id; // we are setting req.user in authentication

    const { name, about } = req.body;
    if (name === undefined && about === undefined) {
      return res.status(400).json({ message: "Nothing to update" });
    }
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (name !== undefined) user.name = name;
    if (about !== undefined) user.about = about;

    await user.save();
   
    res.status(200).json({ message: "Profile updated", user });
  } catch (error) {
    console.error("Error updating profile:", error);
    res.status(500).json({ message: "Failed to update profile" });
  }
};
const updatePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res
        .status(400)
        .json({ message: "Please provide all required fields." });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match" });
    }
    // if (newPassword.length < 6) {
    //     return res.status(400).json({ message: "Password must be at least 6 characters long." });
    // }
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ message: "User not found" });
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      // Use 401 Unauthorized for security issues
      return res.status(401).json({ message: "Incorrect current password." });
    }

    user.password = await bcrypt.hash(newPassword, saltRounds);
    await user.save();

    res.status(200).json({ message: "Password updated successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};


const deleteAccount = async (req, res) => {
  try {
    const { password } = req.body;
    const userId = req.user.id;
    if (!password) {
      return res
        .status(400)
        .json({ message: "Password is required to confirm account deletion." });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ message: "Incorrect password. Account deletion failed." });
    }
    await user.destroy();
    res
      .status(200)
      .json({ message: "Your account has been successfully deleted." });
  } catch (error) {
    console.error("Error deleting account:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
module.exports = {
  getProfile,
  updateProfile,
  updatePassword,
  deleteAccount
};
