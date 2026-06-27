require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const connectDB = require('./config/db');

// Initialize server
const app = express();

// Set trust proxy (important for reverse proxies/load balancers on Render/Railway)
app.set('trust proxy', 1);

// Connect Database
connectDB();

// 1. Mount Secure CORS — mounted early to prevent rate-limited/error responses from being blocked by browser CORS
const corsOptions = {
  origin: (origin, callback) => {
    // If no origin (like same-origin requests or non-browser requests), permit it
    if (!origin) {
      return callback(null, true);
    }

    // In development or local setups, allow any localhost/loopback or local network IP addresses
    const isLocal = origin.startsWith('http://localhost') || 
                    origin.startsWith('http://127.0.0.1') || 
                    origin.startsWith('http://[::1]') ||
                    /^http:\/\/192\.168\.\d+\.\d+/.test(origin) ||
                    /^http:\/\/10\.\d+\.\d+\.\d+/.test(origin) ||
                    /^http:\/\/172\.(1[6-9]|2\d|3[01])\.\d+\.\d+/.test(origin);

    if (process.env.NODE_ENV !== 'production' || isLocal) {
      return callback(null, true);
    }

    // Otherwise, check against whitelisted CLIENT_ORIGIN
    const whitelisted = process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : [];
    if (whitelisted.includes(origin)) {
      return callback(null, true);
    }

    callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-OpenAI-Key-Override', 'X-CSRF-Token', 'X-Refresh-Token']
};
app.use(cors(corsOptions));

// 2. Mount Security Headers (Helmet) — Production-hardened
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: process.env.NODE_ENV === 'production' ? undefined : false,
  hsts: {
    maxAge: 31536000, // 1 year in seconds
    includeSubDomains: true,
    preload: true
  },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  xContentTypeOptions: true,
  xFrameOptions: { action: 'deny' }
}));

// 3. Configure rate limiting — endpoint-specific
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again after 15 minutes.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' }
});

const telemetryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Telemetry rate limit reached.' }
});

app.use('/api/auth', authLimiter);
app.use('/api/tutor/emotion', telemetryLimiter);
app.use('/api/', generalLimiter);

// 4. Production HTTPS redirect
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    if (req.headers['x-forwarded-proto'] !== 'https') {
      return res.redirect(301, `https://${req.hostname}${req.url}`);
    }
    next();
  });
}

app.use(cookieParser());
app.use(express.json({ extended: false, limit: '10mb' }));

// 5. Custom CSRF custom-header security validation middleware
app.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(req.method)) {
    return next();
  }
  // Exempt public auth endpoints (no token available yet)
  const publicPaths = ['/api/auth/register', '/api/auth/login', '/api/auth/forgot-password', '/api/auth/reset-password'];
  if (publicPaths.some(p => req.path.startsWith(p))) {
    return next();
  }
  const token = req.headers['authorization'] || req.headers['x-csrf-token'];
  if (!token) {
    return res.status(403).json({ error: 'Security validation failed: Request custom header verification missing.' });
  }
  next();
});

// Define Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/tutor', require('./routes/tutor'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/files', require('./routes/files'));

// Serve uploaded files statically
const path = require('path');
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Base health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'active', 
    service: 'Sentira AI Tutor Backend',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString()
  });
});

// Global error handler middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal Server Error', message: process.env.NODE_ENV === 'production' ? 'An unexpected error occurred' : err.message });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server started on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
});
