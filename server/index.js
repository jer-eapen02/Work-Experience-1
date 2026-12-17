const path = require('path');
const express = require('express');
const crypto = require('crypto');
const { sendToSupport } = require('./support');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));

const FORM_SECRET = process.env.FORM_SECRET;

if (!FORM_SECRET) {
  throw new Error('FORM_SECRET must be set');
}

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
  const website = (req.body.website || '').trim();
  const form_ts = req.body.form_ts;
  const form_sig = req.body.form_sig;
  const formLoadTime = Math.floor(Date.now() / 1000);
  const submittedTime = Number(form_ts);
  const elapsedSeconds = formLoadTime - submittedTime;

  // Ensures timestamp and signature exist
  if (!Number.isFinite(submittedTime) || !form_sig) {
    return res.json({ ok: true });
  }

  // Verifies that the signature matches the timestamp
  if (signTimestamp(submittedTime) !== form_sig) {
    return res.json({ ok: true });
  }

  // If the website field is filled, we assume it's a bot and don't send the form to support
  if (website) {
    return res.json({ ok: true });
  }

  // If the form is submitted within 3 seconds of loading, we assume it's a bot and don't send the form to support
  if (elapsedSeconds <= 3) {
    return res.json({ ok: true });
  }

  if (!name || !email || !message) {
    return res.status(400).json({ ok: false, error: 'Please fill in your name, email and message.' });
  }

  sendToSupport({ name, email, message });
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Calico Media site running at http://localhost:${PORT}`);
});