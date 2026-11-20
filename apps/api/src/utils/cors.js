import cors from 'cors';
import env from '../config/env.js';
import { logger } from './logger.js';

const allowed = new Set(env.CORS_ORIGINS);
logger.info('CORS allow-list configured', { origins: [...allowed] });

export const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (allowed.has(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-Request-Key'],
});

export default corsMiddleware;