const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const db = require('./db');
const { emailQueue } = require('./queue');
const { signToken, authMiddleware } = require('./auth');

const app = express();
app.use(express.json());

// This serves your frontend HTML/CSS/JS files directly, so you don't need
// a separate frontend server - everything runs on one URL: http://localhost:5000
app.use(express.static(path.join(__dirname, '..', '..', 'frontend')));

// ---------- AUTH ROUTES ----------

app.post('/api/signup', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const existing = db.getUserByEmail(email);
  if (existing) return res.status(409).json({ error: 'User already exists' });

  const hash = await bcrypt.hash(password, 10);
  const user = db.createUser(email, hash);
  const token = signToken(user);
  res.json({ token, user: { id: user.id, email: user.email } });
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const user = db.getUserByEmail(email);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const token = signToken(user);
  res.json({ token, user: { id: user.id, email: user.email } });
});

// ---------- EMAIL ROUTES (all require login) ----------

app.post('/api/emails', authMiddleware, async (req, res) => {
  const { to_email, subject, body, send_at } = req.body;
  if (!to_email || !subject || !body || !send_at) {
    return res.status(400).json({ error: 'to_email, subject, body, send_at are all required' });
  }

  const sendAtDate = new Date(send_at);
  if (isNaN(sendAtDate.getTime())) {
    return res.status(400).json({ error: 'send_at must be a valid date/time' });
  }

  // 1. Save the email to the database with status "pending"
  const email = db.insertEmail(
    req.user.id,
    to_email,
    subject,
    body,
    sendAtDate.toISOString()
  );

  // 2. Work out how many milliseconds from now until it should be sent
  const delay = Math.max(0, sendAtDate.getTime() - Date.now());

  // 3. Add a delayed job to the queue. BullMQ stores this in Redis,
  //    which is what makes it survive a server restart.
  const job = await emailQueue.add(
    'send-email',
    { emailId: email.id },
    { delay, jobId: `email-${email.id}`, removeOnComplete: true, removeOnFail: false }
  );

  db.setEmailJobId(email.id, job.id);

  res.status(201).json({ message: 'Email scheduled', emailId: email.id, sendAt: sendAtDate.toISOString() });
});

app.get('/api/emails', authMiddleware, (req, res) => {
  const rows = db.listEmailsByUser(req.user.id);
  res.json(rows);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server + frontend running at http://localhost:${PORT}`);
});
