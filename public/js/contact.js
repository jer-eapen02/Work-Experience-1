const form = document.getElementById('contact-form');
const statusEl = document.getElementById('form-status');
const newInput = document.querySelector('#website');
const loadedAt = Date.now();

let formToken = {
  timestamp: null,
  signature: null
};

// Function to load a new timestamp and signature from the server
async function loadFormToken() {
  try {
    const response = await fetch('/api/form-token');
    if (!response.ok) throw new Error('Failed to load form token');
    const payload = await response.json();
    formToken.timestamp = payload.timestamp;
    formToken.signature = payload.signature;
    return true;
  } catch (error) {
    console.error('Error loading form token:', error);
    formToken.timestamp = null;
    formToken.signature = null;
    return false;
  }
}

// Load a new timestamp and signature when the page loads
loadFormToken();

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  statusEl.textContent = '';
  statusEl.className = 'form-status';
  const filledInput = newInput.value.trim();

  // If the website field is filled, we assume it's a bot and don't send the form to support
  if (filledInput) {
    form.reset();
    statusEl.textContent = "Thanks, we'll be in touch within one business day.";
    statusEl.classList.add('form-status--success');
    button.disabled = false;
    return;
  }

  // If the form is submitted within 3 seconds of loading, we assume it's a bot and don't send the form to support
  if (Date.now() - loadedAt <= 3000) {
    form.reset();
    statusEl.textContent = "Thanks, we'll be in touch within one business day.";
    statusEl.classList.add('form-status--success');
    button.disabled = false;
    return;
  }


  // Check if the form token is valid
  if (!formToken.timestamp || !formToken.signature) {
    statusEl.textContent = 'Unable to submit right now. Please refresh and try again.';
    statusEl.classList.add('form-status--error');
    button.disabled = false;
    return;
  }

  const data = {
    ...Object.fromEntries(new FormData(form)),
    form_ts: formToken.timestamp,
    form_sig: formToken.signature
  };

  try {
    const response = await fetch('/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await response.json();

    if (!result.ok) {
      throw new Error(result.error || 'Something went wrong.');
    }

    form.reset();
    statusEl.textContent = "Thanks, we'll be in touch within one business day.";
    statusEl.classList.add('form-status--success');
    loadFormToken(); // Load a new timestamp and signature after successful submission
  } catch (error) {
    statusEl.textContent = error.message || 'Something went wrong. Please email hello@calicomedia.co instead.';
    statusEl.classList.add('form-status--error');
  } finally {
    button.disabled = false;
  }
});
