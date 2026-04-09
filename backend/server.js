require('dotenv').config();
const http       = require('http');
const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const rateLimit  = require('express-rate-limit');
const connectDB  = require('./config/db');
const initSocket = require('./socket');

// ── JWT secret validation ────────────────────────────────────────────────────
const JWT_SECRET = process.env.JWT_SECRET;
const WEAK_DEFAULTS = ['your_super_secret_jwt_key_change_in_production', 'secret', 'changeme'];
const isProduction = process.env.NODE_ENV === 'production';

if (!JWT_SECRET || JWT_SECRET.trim() === '') {
  if (isProduction) {
    console.error('[FATAL] JWT_SECRET is not set. Refusing to start in production.');
    process.exit(1);
  } else {
    console.warn('[WARN] JWT_SECRET is not set. Set it in your .env before deploying.');
  }
} else if (WEAK_DEFAULTS.includes(JWT_SECRET) || JWT_SECRET.length < 32) {
  if (isProduction) {
    console.error('[FATAL] JWT_SECRET is too weak or uses a known default. Refusing to start in production.');
    process.exit(1);
  } else {
    console.warn('[WARN] JWT_SECRET appears weak. Use a long random string in production.');
  }
}

// ── Route imports ────────────────────────────────────────────────────────────
const authRoutes      = require('./routes/auth');
const projectRoutes   = require('./routes/projects');
const taskRoutes      = require('./routes/tasks');
const dashboardRoutes = require('./routes/dashboard');
const settingsRoutes  = require('./routes/settings');
const messageRoutes   = require('./routes/messages');
const reportsRoutes   = require('./routes/reports');

const path       = require('path');

const app        = express();
const httpServer = http.createServer(app);
const io         = initSocket(httpServer);

// Make io available inside route controllers via req.app.get('io')
app.set('io', io);

// ── Security middleware ───────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json({ limit: '50kb' }));

// ── Static file serving for avatar uploads ───────────────────────────────────
// Serves files from backend/uploads/avatars at /uploads/avatars/*
// Only image files exist here; directory listing is disabled by default.
// Override CORP to allow cross-origin loading (frontend and backend are on different domains in production).
app.use('/uploads/avatars', (_req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}, express.static(path.join(__dirname, 'uploads', 'avatars'), {
  maxAge: 0,
  etag: true,
  dotfiles: 'deny',
}));

// Rate limiter for auth routes only (brute-force protection)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later.' },
});
app.use('/api/auth', authLimiter);

// ── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth',      authRoutes);
app.use('/api/projects',  projectRoutes);
app.use('/api/tasks',     taskRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/settings',  settingsRoutes);
app.use('/api/messages',  messageRoutes);
app.use('/api/reports',   reportsRoutes);

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// ── Central error handlers ───────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ message: 'Not found' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ message: 'Server error' });
});

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

const { startScheduler } = require('./services/scheduler');
const Conversation = require('./models/Conversation');

connectDB().then(async () => {
  // Drop legacy 2-person compound index (one-time migration, safe no-op after)
  await Conversation.dropLegacyIndex();

  httpServer.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    startScheduler();
  });
});
