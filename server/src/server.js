import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, isDBConnected } from './config/db.js';
import agreementRoutes from './routes/agreementRoutes.js';
import authRoutes from './routes/authRoutes.js';

// Resolve directory paths for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRootDir = path.resolve(__dirname, '../');
const uploadsDir = path.join(__dirname, '../uploads');

// Load environment variables reliably from .env and server/.env
dotenv.config();
dotenv.config({ path: path.join(serverRootDir, '.env') });

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
// Allow credentials (cookies) from frontend and configured Vercel/CORS origins
const configuredOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
  ...configuredOrigins,
  ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
    : []),
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (same-origin, mobile apps, curl, server-to-server)
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        origin.endsWith('.vercel.app') ||
        process.env.NODE_ENV !== 'production'
      ) {
        callback(null, true);
      } else {
        callback(new Error(`CORS origin not allowed: ${origin}`));
      }
    },
    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));

// Ensure MongoDB connection is ready for every API request (essential for Vercel serverless)
export const ensureDB = async () => {
  if (!isDBConnected()) {
    await connectDB();
  }
};

app.use('/api', async (req, res, next) => {
  await ensureDB();
  next();
});

// Serve static uploaded images (local development; Vercel uses inline base64 data URLs)
if (!process.env.VERCEL) {
  app.use('/uploads', express.static(uploadsDir));
  app.use('/api/uploads', express.static(uploadsDir));
}

// Health & Diagnostic Route
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'Vishwas Micro-Agreement API',
    database: {
      connected: isDBConnected(),
      status: isDBConnected() ? 'connected' : 'disconnected',
    },
    googleOAuthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID),
  });
});

// Primary API Routes
app.use('/api/auth', authRoutes);
app.use('/api/agreements', agreementRoutes);

// Root fallback
app.get('/', (req, res) => {
  res.send({
    message: 'Welcome to Vishwas Micro-Agreement Backend API',
    documentation: 'Use /api/agreements for CRUD endpoints, /api/auth for authentication, /api/health for system status.',
  });
});

// 404 Route Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Cannot ${req.method} ${req.originalUrl} - Route not found`,
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Unhandled Server Error]:', err);
  res.status(500).json({
    success: false,
    message: 'An unexpected internal server error occurred',
    error: process.env.NODE_ENV === 'production' ? null : err.message,
  });
});

// Server Initialization
const startServer = async () => {
  // Attempt DB Connection
  await connectDB();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`====================================================`);
    console.log(`🚀 Vishwas Server running on http://0.0.0.0:${PORT} (all interfaces)`);
    console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
    console.log(`📝 Agreements API: http://localhost:${PORT}/api/agreements`);
    console.log(`🔐 Auth API: http://localhost:${PORT}/api/auth`);
    console.log(`====================================================`);
  });
};

// Start HTTP server only when running outside Vercel serverless and test mode
if (!process.env.VERCEL && process.env.NODE_ENV !== 'test') {
  startServer();
}

export default app;
