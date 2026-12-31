const express = require('express');
const path = require('node:path');
const sendEmail = require('../api/send-email');
const validatePromo = require('../api/validate-promo');

const app = express();
const port = Number(process.env.PORT || 3000);
const dist = path.join(__dirname, '..', 'dist');

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Keep the original Vercel-compatible API handlers and their business rules.
app.post('/api/send-email', (req, res) => sendEmail(req, res));
app.post('/api/validate-promo', (req, res) => validatePromo(req, res));

app.use(express.static(dist));
app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));

app.listen(port, () => {
  console.log(`Fortune Loan Services React app listening on http://localhost:${port}`);
});
