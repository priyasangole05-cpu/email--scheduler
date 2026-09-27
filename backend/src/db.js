const fs = require('fs');
const path = require('path');

// This is a super simple "database" - it just reads and writes a JSON file
// on disk (backend/data.json). No installation needed, works on every computer,
// and still fully proves persistence: the file is on disk, not in memory.
const DB_FILE = path.join(__dirname, '..', 'data.json');

function load() {
  if (!fs.existsSync(DB_FILE)) {
    return { users: [], emails: [], nextUserId: 1, nextEmailId: 1 };
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
}

function save(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

module.exports = {
  getUserByEmail(email) {
    const data = load();
    return data.users.find((u) => u.email === email);
  },

  createUser(email, passwordHash) {
    const data = load();
    const user = { id: data.nextUserId++, email, password_hash: passwordHash };
    data.users.push(user);
    save(data);
    return user;
  },

  getEmailById(id) {
    const data = load();
    return data.emails.find((e) => e.id === id);
  },

  insertEmail(userId, to_email, subject, body, send_at) {
    const data = load();
    const email = {
      id: data.nextEmailId++,
      user_id: userId,
      to_email,
      subject,
      body,
      send_at,
      status: 'pending',
      job_id: null,
      preview_url: null,
      error: null
    };
    data.emails.push(email);
    save(data);
    return email;
  },

  setEmailJobId(id, jobId) {
    const data = load();
    const email = data.emails.find((e) => e.id === id);
    if (email) email.job_id = jobId;
    save(data);
  },

  markEmailSent(id, previewUrl) {
    const data = load();
    const email = data.emails.find((e) => e.id === id);
    if (email) {
      email.status = 'sent';
      email.preview_url = previewUrl;
    }
    save(data);
  },

  markEmailFailed(id, errorMsg) {
    const data = load();
    const email = data.emails.find((e) => e.id === id);
    if (email) {
      email.status = 'failed';
      email.error = errorMsg;
    }
    save(data);
  },

  listEmailsByUser(userId) {
    const data = load();
    return data.emails
      .filter((e) => e.user_id === userId)
      .sort((a, b) => new Date(b.send_at) - new Date(a.send_at));
  }
};
