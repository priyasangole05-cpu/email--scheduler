const token = localStorage.getItem('token');
if (!token) window.location.href = 'index.html';

document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.removeItem('token');
  window.location.href = 'index.html';
});

async function loadEmails() {
  const res = await fetch('/api/emails', {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (res.status === 401) {
    localStorage.removeItem('token');
    window.location.href = 'index.html';
    return;
  }
  const emails = await res.json();

  const scheduledBody = document.querySelector('#scheduledTable tbody');
  const sentBody = document.querySelector('#sentTable tbody');
  scheduledBody.innerHTML = '';
  sentBody.innerHTML = '';

  emails.forEach((e) => {
    if (e.status === 'pending') {
      scheduledBody.innerHTML += `<tr><td>${e.to_email}</td><td>${e.subject}</td><td>${new Date(e.send_at).toLocaleString()}</td><td>${e.status}</td></tr>`;
    } else {
      const preview = e.preview_url ? `<a href="${e.preview_url}" target="_blank">view</a>` : (e.error || '-');
      sentBody.innerHTML += `<tr><td>${e.to_email}</td><td>${e.subject}</td><td>${e.status}</td><td>${preview}</td></tr>`;
    }
  });
}

document.getElementById('composeForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const to_email = document.getElementById('to_email').value;
  const subject = document.getElementById('subject').value;
  const body = document.getElementById('body').value;
  const send_at = document.getElementById('send_at').value;

  const res = await fetch('/api/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ to_email, subject, body, send_at })
  });
  const data = await res.json();
  const msgEl = document.getElementById('composeMsg');
  msgEl.textContent = res.ok ? 'Scheduled!' : (data.error || 'Error scheduling email');
  if (res.ok) {
    document.getElementById('composeForm').reset();
    loadEmails();
  }
});

loadEmails();
setInterval(loadEmails, 5000);
