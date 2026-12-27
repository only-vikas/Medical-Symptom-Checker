const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const apiRouter = require('./routes/api');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const isProduction = process.env.NODE_ENV === 'production';
const clientDistPath = path.resolve(__dirname, '../client/dist');
const clientIndexPath = path.join(clientDistPath, 'index.html');

// Trust Render / reverse-proxy headers for accurate client IP & HTTPS detection
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// CORS allowlist + automatic same-origin support (for single-URL Render deployment)
const configuredOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (process.env.RENDER_EXTERNAL_URL) {
  configuredOrigins.push(process.env.RENDER_EXTERNAL_URL.trim().replace(/\/+$/, ''));
}

app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    if (!origin) {
      return callback(null, { origin: true });
    }

    const normalizedOrigin = origin.replace(/\/+$/, '');
    const host = req.get('host');
    const sameOriginHttp = host ? `http://${host}` : null;
    const sameOriginHttps = host ? `https://${host}` : null;

    if (
      configuredOrigins.includes(normalizedOrigin) ||
      normalizedOrigin === sameOriginHttp ||
      normalizedOrigin === sameOriginHttps
    ) {
      return callback(null, {
        origin: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization']
      });
    }

    return callback(new Error(`CORS policy blocked origin: ${origin}`));
  })
);

// Lightweight in-memory sliding-window rate limiter
function createRateLimiter({ windowMs, maxRequests, message }) {
  const hits = new Map();

  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (now > entry.resetAt) hits.delete(key);
    }
  }, windowMs);
  timer.unref();

  return (req, res, next) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const record = hits.get(key);

    if (!record || now > record.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    record.count += 1;
    if (record.count > maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil((record.resetAt - now) / 1000)));
      return res.status(429).json({ message });
    }
    return next();
  };
}

app.use(express.json({ limit: '64kb' }));

// Handle malformed JSON and CORS errors cleanly
app.use((err, _req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Malformed JSON request body.' });
  }
  if (err && err.message && err.message.startsWith('CORS policy blocked')) {
    return res.status(403).json({ message: err.message });
  }
  return next(err);
});

app.use(
  '/api',
  createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 120,
    message: 'Too many API requests. Please wait a minute and try again.'
  })
);

app.use(
  '/api/chat',
  createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 20,
    message: 'AI chat rate limit reached. Please wait a moment before sending more messages.'
  })
);

app.use('/api', apiRouter);

// Any unknown /api/* route returns 404 JSON rather than SPA index.html
app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'API route not found.' });
});

// Serve built React frontend directly when client/dist is present
if (fs.existsSync(clientIndexPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (_req, res) => {
    res.sendFile(clientIndexPath);
  });
} else {
  app.get('/', (_req, res) => {
    res.json({
      service: 'Medical Symptom Checker API',
      status: 'running',
      health: '/api/health'
    });
  });

  app.use((_req, res) => {
    res.status(404).json({ message: 'Route not found.' });
  });
}

app.use((err, _req, res, _next) => {
  console.error('Unhandled API error:', err);
  res.status(500).json({
    message: 'Internal server error',
    detail: !isProduction ? err.message : undefined
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Medical Symptom Checker running at http://localhost:${PORT}`);
  });
}

module.exports = app;
