import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

const skip = () => env.RATE_LIMIT_DISABLED;

const commonOptions = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip,
  handler: (req, res) => {
    res.status(429).json({
      status: 'error',
      message: 'Too many requests. Please try again later.',
    });
  },
};

export const loginLimiter = rateLimit({ ...commonOptions, windowMs: 60 * 1000, limit: 5 });
export const authLimiter = rateLimit({ ...commonOptions, windowMs: 60 * 1000, limit: 20 });
export const tenantLimiter = rateLimit({ ...commonOptions, windowMs: 60 * 60 * 1000, limit: 3 });
export const apiLimiter = rateLimit({ ...commonOptions, windowMs: 60 * 1000, limit: 300 });
export const refreshLimiter = rateLimit({ ...commonOptions, windowMs: 60 * 1000, limit: 10 });
export const logoutLimiter = rateLimit({ ...commonOptions, windowMs: 60 * 1000, limit: 20 });