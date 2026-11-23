// Generates a unique request ID per incoming request.
// - Stored on req.id (UUID string)
// - Echoed back in the X-Request-ID response header
// - Included in structured log lines (via logger middleware)
//
// This lets support/debugging correlate a user's request with the exact
// server logs and audit_logs rows for that request.

import crypto from 'node:crypto';

export const requestIdMiddleware = (req, res, next) => {
  req.id = crypto.randomUUID();
  res.setHeader('X-Request-ID', req.id);
  next();
};

export default requestIdMiddleware;