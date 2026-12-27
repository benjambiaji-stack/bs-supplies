import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import env from './config/env.js';
import { requestLogger } from './utils/logger.js';
import corsMiddleware from './utils/cors.js';
import { requestIdMiddleware } from './middleware/request-id.middleware.js';
import {
  apiLimiter,
  authLimiter,
  loginLimiter,
  tenantLimiter,
  refreshLimiter,
  logoutLimiter,
} from './middleware/rate-limit.middleware.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initSentry } from './config/sentry.js';

import tenantRoutes from './routes/tenant.routes.js';
import authRoutes from './routes/auth.routes.js';
import productRoutes from './routes/product.routes.js';
import categoryRoutes from './routes/category.routes.js';
import preferencesRoutes from './routes/preferences.routes.js';
import branchRoutes from './routes/branch.routes.js';
import roleRoutes from './routes/role.routes.js';
import stockRoutes from './routes/stock.routes.js';
import chatRoutes from './routes/chat.routes.js';
import saleRoutes from './routes/sale.routes.js';
import reportRoutes from './routes/report.routes.js';
import auditLogsRoutes from './routes/audit-logs.routes.js';

const app = express();
initSentry(app);

app.set('trust proxy', 1);

// Request ID MUST be first so it is available to all downstream middleware
app.use(requestIdMiddleware);

app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'same-site' },
  })
);
app.use(corsMiddleware);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(requestLogger);
app.use('/api/v1', apiLimiter);

app.get('/api/v1/health', async (req, res) => {
  const startedAt = process.uptime();
  let dbOk = false;
  try {
    const { query } = await import('./config/db.js');
    await query('SELECT 1');
    dbOk = true;
  } catch { dbOk = false; }
  res.status(dbOk ? 200 : 503).json({
    status: dbOk ? 'success' : 'degraded',
    message: 'API is running',
    uptimeSeconds: Math.floor(startedAt),
    environment: env.NODE_ENV,
    db: dbOk ? 'up' : 'down',
    version: '0.1.0',
  });
});

app.use('/api/v1/auth/login', loginLimiter);
app.use('/api/v1/auth/refresh', refreshLimiter);
app.use('/api/v1/auth/logout', logoutLimiter);
app.use('/api/v1/auth', authLimiter, authRoutes);

app.use('/api/v1/tenants', tenantRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/user-preferences', preferencesRoutes);
app.use('/api/v1/branches', branchRoutes);
app.use('/api/v1/roles', roleRoutes);
app.use('/api/v1/stock', stockRoutes);
app.use('/api/v1/chat', chatRoutes);
app.use('/api/v1/sales', saleRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/audit-logs', auditLogsRoutes);

// Serve the React build if present (production / combined deployment).
// The web app is built into apps/web/dist and copied into the Docker image.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDist = path.resolve(__dirname, '../../web/dist');
app.use(express.static(webDist, { index: false }));

// SPA fallback: any non-API GET returns index.html so React Router handles it.
app.get(/^(?!\/api\/).*/, (req, res, next) => {
  res.sendFile(path.join(webDist, 'index.html'), (err) => {
    if (err) next();
  });
});

app.use(notFoundHandler);
app.use(errorHandler);

console.log(`BS Supplies API starting (env=${env.NODE_ENV}, port=${env.API_PORT})`);

export default app;












