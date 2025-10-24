require('dotenv').config();
// require('dotenv').config({ path: '/var/configs/expensetrackingapp/.env' });
console.log("MAIL:", process.env.MAIL);
console.log("MAIL_PASSWORD:", process.env.MAIL_PASSWORD);

const nodeMailer = require('nodemailer');
const transporter = nodeMailer.createTransport({
    secure:true,
    host:'smtp.gmail.com',
    port: 465,
    auth:{
        user:process.env.MAIL,
        pass:process.env.MAIL_PASSWORD
    }
});
async function sendMail({ toEmail, subject, html, text }) {
  try {
    const info = await transporter.sendMail({
      from: process.env.MAIL,
      to: toEmail,
      subject,
      html,
      text,
    });
    console.log("Email sent:", info.response);
    return info; 
  } catch (err) {
    console.error("Email error:", err);
    throw err; 
  }
}

module.exports = {sendMail};