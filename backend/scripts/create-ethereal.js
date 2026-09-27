const nodemailer = require('nodemailer');

// Run this once with: npm run create-ethereal
// It generates a free, temporary fake-email inbox for testing and prints
// the credentials you need to paste into your .env file.
(async () => {
  const account = await nodemailer.createTestAccount();
  console.log('\nAdd these two lines to your backend/.env file:\n');
  console.log(`ETHEREAL_USER=${account.user}`);
  console.log(`ETHEREAL_PASS=${account.pass}`);
  console.log('');
})();
