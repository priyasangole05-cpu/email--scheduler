const { Worker } = require('bullmq');
const { connection } = require('./queue');
const db = require('./db');
const { sendEmail } = require('./mailer');
require('dotenv').config();

// This is a SEPARATE process from server.js on purpose - in a real system,
// the "API" and the "thing that does the actual work" are usually split apart.
// You will run this in its own terminal window with: npm run worker
const worker = new Worker(
  'emailQueue',
  async (job) => {
    const { emailId } = job.data;
    const email = db.getEmailById(emailId);
    if (!email) throw new Error(`Email row ${emailId} not found`);

    try {
      const { previewUrl } = await sendEmail({
        to: email.to_email,
        subject: email.subject,
        body: email.body
      });
      db.markEmailSent(emailId, previewUrl);
      console.log(`Sent email #${emailId} - preview: ${previewUrl}`);
    } catch (err) {
      db.markEmailFailed(emailId, err.message);
      throw err;
    }
  },
  {
    connection,
    concurrency: 5,                     // process up to 5 emails at the same time
    limiter: { max: 10, duration: 1000 } // but never more than 10 per second
  }
);

worker.on('completed', (job) => console.log(`Job ${job.id} completed`));
worker.on('failed', (job, err) => console.error(`Job ${job?.id} failed:`, err.message));

console.log('Email worker started - waiting for jobs...');
