const path = require('path');
const express = require('express');
const crypto = require('crypto');
const { sendToSupport } = require('./support');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));

const FORM_SECRET = process.env.FORM_SECRET || 'dev-secret';

function signTimestamp(timestamp) {
  return crypto
    .createHmac('sha256', FORM_SECRET)
    .update(timestamp.toString())
    .digest('hex');
}

// Issues timestamp to contact.js
app.get('/api/form-token', (req, res) => {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signTimestamp(timestamp);

  res.json({ timestamp, signature });
});

app.post('/contact', (req, res) => {
  const name = (req.body.name || '').trim();
  const email = (req.body.email || '').trim();
  const message = (req.body.message || '').trim();
  const company = (req.body.company || '').trim();
  const form_ts = req.body.form_ts;
  const form_sig = req.body.form_sig;
  const formLoadTime = Math.floor(Date.now() / 1000);
  const submittedTime = parseInt(form_ts, 10);
  const elapsedSeconds = formLoadTime - submittedTime;

  // Ensures timestamp and signature exist
  if (!submittedTime || !form_sig || isNaN(submittedTime)) {
    return res.status(400).json({ ok: false, error: 'Invalid submission.' });
  }

  // Verifies that the signature matches the timestamp
  if (signTimestamp(submittedTime) !== form_sig) {
    return res.status(403).json({ ok: false, error: 'Security check failed.' });
  }

  if (!name || !email || !message) {
    return res.status(400).json({ ok: false, error: 'Please fill in your name, email and message.' });
  }

  // If the company field is filled, we assume it's a bot and don't send the form to support
  if (company) {
    return res.json({ ok: true });
  }

  // If the form is submitted within 3 seconds of loading, we assume it's a bot and don't send the form to support
  if (elapsedSeconds <= 3) {
    return res.json({ ok: true });
  }

  sendToSupport({ name, email, message });
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Calico Media site running at http://localhost:${PORT}`);
});