import env from '../config/env.js';
import { logger } from '../utils/logger.js';

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  const isProd = env.NODE_ENV === 'production';

  logger.error('unhandled_error', {
    method: req.method,
    path: req.originalUrl || req.url,
    status,
    name: err.name,
    message: err.message,
    stack: isProd ? undefined : err.stack,
  });

  const clientMessage = isProd
    ? status >= 500
      ? 'Internal server error'
      : err.message || 'Request failed'
    : err.message || 'Internal server error';

  res.status(status).json({ status: 'error', message: clientMessage });
};

export const notFoundHandler = (req, res) => {
  res.status(404).json({ status: 'error', message: 'Route not found' });
};

export default errorHandler;