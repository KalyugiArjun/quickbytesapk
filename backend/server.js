import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import morgan from 'morgan';
import path from 'path';
import zlib from 'zlib';
import connectDB from './config/db.js';
import errorHandler from './middleware/errorHandler.js';
import {
  securityHeaders,
  sanitizeInput,
  apiRateLimiter
} from './middleware/security.js';

// Load routes
import authRoutes from './routes/authRoutes.js';
import restaurantRoutes from './routes/restaurantRoutes.js';
import menuRoutes from './routes/menuRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import couponRoutes from './routes/couponRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

dotenv.config();

// Fail fast if JWT_SECRET is missing
if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
  console.error('FATAL ERROR: JWT_SECRET environment variable is not set. Server will not start.');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security headers, lightweight async gzip compression & body parser
app.use(securityHeaders);
app.use((req, res, next) => {
  const acceptEncoding = req.headers['accept-encoding'] || '';
  if (!acceptEncoding.includes('gzip')) return next();
  const origJson = res.json.bind(res);
  res.json = (body) => {
    try {
      const jsonStr = JSON.stringify(body);
      if (jsonStr.length < 1024 || res.headersSent) {
        return origJson(body);
      }
      zlib.gzip(Buffer.from(jsonStr), (gzErr, compressed) => {
        if (gzErr || res.headersSent) {
          return origJson(body);
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', compressed.length);
        res.end(compressed);
      });
      return res;
    } catch {
      return origJson(body);
    }
  };
  next();
});
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(sanitizeInput);

// Enable strict CORS for configured origins, localhost, and Capacitor
const extraOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const isAllowedOrigin = (origin) => {
  if (!origin) return true; // Mobile apps / non-browser clients
  if (process.env.CLIENT_URL && origin === process.env.CLIENT_URL) return true;
  if (extraOrigins.includes(origin)) return true;
  if (origin === 'capacitor://localhost' || origin === 'http://localhost' || origin === 'https://localhost') {
    return true;
  }

  try {
    const parsed = new URL(origin);
    const host = parsed.hostname;
    if (host === 'localhost' || host === '127.0.0.1') return true;
    if (host === 'quickbytesapk.vercel.app' || host === 'thequickbites.vercel.app') return true;
    if (process.env.NODE_ENV !== 'production') {
      if (host.startsWith('192.168.') || host.startsWith('10.')) {
        return true;
      }
    }
  } catch {
    return false;
  }

  return false;
};

app.use(cors({
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    const corsError = new Error('CORS policy: Origin not allowed');
    corsError.statusCode = 403;
    return callback(corsError);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

app.use('/api', (req, res, next) => {
  // Don't charge SSE stream reconnects or uptime health pings against API quota
  if (req.path === '/health' || req.path === '/orders/stream') return next();
  return apiRateLimiter(req, res, next);
});

// Logger in dev
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Serve uploaded static files
const uploadsPath = path.resolve('uploads');
app.use('/uploads', express.static(uploadsPath));

// Root info route for Render
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'online',
    app: 'QuickBite Food Ordering API',
    tagline: 'Khaao Pio Moj Karo',
    health: '/api/health',
    timestamp: new Date().toISOString()
  });
});

// API health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'online',
    app: 'QuickBite Food Ordering API',
    tagline: 'Khaao Pio Moj Karo',
    timestamp: new Date().toISOString()
  });
});

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/admin', adminRoutes);

// Centralized error handler
app.use(errorHandler);

// Start server
const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`\n======================================================`);
      console.log(`🍕 QuickBite API Server is running on port ${PORT}`);
      console.log(`✨ Tagline: Khaao Pio Moj Karo`);
      console.log(`🌐 Base URL: http://0.0.0.0:${PORT}`);
      console.log(`🔗 Health Check: http://0.0.0.0:${PORT}/api/health`);
      console.log(`======================================================\n`);
    });
  } catch (err) {
    console.error('Failed to start QuickBite server:', err);
    process.exit(1);
  }
};

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isDirectRun) {
  startServer();
}
