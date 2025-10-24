const bcrypt = require("bcrypt");
const sequelize = require("../utilities/sql"); 
const saltRounds = 10;
const jwt = require("jsonwebtoken");
const { Op } = require("sequelize");
const { v4: uuidv4 } = require("uuid");
const { sendMail } = require("../services/emailService");
const User = require("../models/users");
const generateAccessToken = (loggeduser) => {
  const payload = {
    user: {
      id: loggeduser.id,
      role: loggeduser.role,
    },
  };
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1h" });
};

const postUsers = async(req,res)=>{
  const t = await sequelize.transaction();
    try {
    const {name,email,phone,password} = req.body;
    if(!name || !email || !phone ||!password) {
      await t.rollback();
      //400 bad request
      return res.status(400).json({
        message:"Validation error:Please provide name, email, phone, and password."
      });
    }
    const existingUser = await User.findOne({
      where:{email},
      transaction:t
    });
    if(existingUser){
      await t.rollback();
      //409 conflict
      return res.status(409).json({
        message:"A user with this email adddress already exists"
      });
    }
    //bcrypt one way hasing, where when we compare we will internally hash the enetered password then compare with stored password
    const hashedPassword = await bcrypt.hash(password,saltRounds);
    const newUser = await User.create({
      name,
      email,
      phone,
      password:hashedPassword
    },{transaction:t});
    await t.commit(); // we will commit if everything is right if this doesn't succed then we will rollback
    res.status(201).json({
      message:"User registered successfully",
      user:newUser
    });
  } catch (error) {
    await t.rollback();
    //500 server error
    res.status(500).json({
      message:"An internal server error occured"
    })
  }
}
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const loggeduser = await User.findOne({ where: { email } });
    if (!loggeduser) {
      return res.status(400).json({ message: "Invalid credentials." });
    }
    const isPasswordValid = await bcrypt.compare(password, loggeduser.password);
    if (!isPasswordValid) {
      return res.status(400).json({ message: "Invalid credentials." });
    }

    // Generate JWT token for the authenticated user
    const token = generateAccessToken(loggeduser);
    res
      .status(200)
      .cookie("token", token, {
        httpOnly: true, // Cookie not accessible via JS (prevents XSS attacks)
        secure: false, // Set true in production (HTTPS only)
        sameSite: "strict", // Prevents CSRF attacks
      })
      .json({
        message: "Login successful",
        token, // Include JWT in response body as well
        user: loggeduser,
      });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

const requestPasswordReset = async (req, res) => {
  const { email } = req.body;

  if (!email) return res.status(400).json({ error: "Email is required" });

  try {
    const user = await User.findOne({ where: { email } });
    if (!user)
      return res
        .status(200) // don't reveal whether email exists
        .json({ message: "If this email exists, a reset link has been sent." });

    const token = uuidv4();
    const expiry = new Date(Date.now() + 15 * 60 * 1000); // 15 mins

    await user.update({
      resetToken: token,
      resetTokenExpiry: expiry,
    });

    const resetLink = `${process.env.BASE_URL || 'http://localhost:3000'}/reset-password/${token}`;

    try {
      await sendMail({
        toEmail: email,
        subject: "Reset your password",
        html: `<p>Hello,</p>
               <p>You requested a password reset. Click below:</p>
               <a href="${resetLink}">Reset Password</a>
               <p>Link expires in 15 minutes.</p>`,
        text: `Visit the following link to reset your password: ${resetLink}`,
      });
    } catch (err) {
      console.error("Email sending failed:", err);
      return res.status(500).json({ error: "Failed to send reset email" });
    }

    res
      .status(200)
      .json({ message: "If this email exists, a reset link has been sent." });
  } catch (err) {
    console.error("Forgot password error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

// --- Reset password using token ---
const updatenewPassword = async (req, res) => {
  const { token } = req.params;
  const { newPassword, confirmPassword } = req.body;

  if (!token) return res.status(400).json({ error: "Token is required" });
  if (!newPassword || !confirmPassword)
    return res.status(400).json({ error: "All fields are required" });
  if (newPassword !== confirmPassword)
    return res.status(400).json({ error: "Passwords do not match" });

  try {
    const user = await User.findOne({
      where: {
        resetToken: token,
        resetTokenExpiry: { [Op.gt]: new Date() }, // not expired
      },
    });

    if (!user)
      return res
        .status(400)
        .json({ error: "Token expired or invalid" });

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await user.update({
      password: hashedPassword,
      resetToken: null,
      resetTokenExpiry: null,
    });

    res.status(200).json({ message: "Password updated successfully" });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

module.exports ={
    postUsers,
    loginUser,
    requestPasswordReset,
    updatenewPassword
}