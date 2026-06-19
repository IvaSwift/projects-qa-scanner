// Intentional issues:
//   - No Content-Security-Policy header
//   - No X-Frame-Options header
//   - CORS wildcard (Access-Control-Allow-Origin: *)
//   - No HSTS
//   - console.log with sensitive data (see below)

const express = require('express');
const app = express();

// HACK: wildcard CORS — should be restricted to known origins
app.use((_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE');
  next();
});

app.use(express.json());

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// TODO: add proper error handling middleware
// FIXME: no request logging
app.listen(3000, () => {
  console.log('Server running on port 3000');
  // HACK: logging DB credentials for debugging — NEVER do this in production
  console.log('DB password:', 'P@ssw0rd!hardcoded');
});
