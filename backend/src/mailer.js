const nodemailer = require('nodemailer');
require('dotenv').config();

// Ethereal is a fake SMTP service made for testing - it never delivers real email,
// it just captures it and gives you a "preview URL" so you can see what would have been sent.
const transporter = nodemailer.createTransport({
  host: 'smtp.ethereal.email',
  port: 587,
  secure: false,
  auth: {
    user: process.env.ETHEREAL_USER,
    pass: process.env.ETHEREAL_PASS
  }
});

async function sendEmail({ to, subject, body }) {
  const info = await transporter.sendMail({
    from: '"Email Scheduler" <scheduler@example.com>',
    to,
    subject,
    text: body
  });
  return {
    messageId: info.messageId,
    previewUrl: nodemailer.getTestMessageUrl(info)
  };
}

module.exports = { sendEmail };
