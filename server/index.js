const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const apiRouter = require('./routes/api');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173'
}));
app.use(express.json());

app.use('/api', apiRouter);

app.use((err, _req, res, _next) => {
  console.error('Unhandled API error:', err);
  res.status(500).json({
    message: 'Internal server error',
    detail: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

app.listen(PORT, () => {
  console.log(`Medical Symptom Checker API running at http://localhost:${PORT}`);
});
