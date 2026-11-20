// Minimal structured logger. One JSON object per line.

function write(level, message, fields = {}) {
  const record = { timestamp: new Date().toISOString(), level, message, ...fields };
  const line = JSON.stringify(record);
  if (level === 'error') console.error(line);
  else console.log(line);
}

export const logger = {
  info: (message, fields) => write('info', message, fields),
  warn: (message, fields) => write('warn', message, fields),
  error: (message, fields) => write('error', message, fields),
};

export const requestLogger = (req, res, next) => {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    write(res.statusCode >= 500 ? 'error' : 'info', 'request', {
      method: req.method,
      path: req.originalUrl || req.url,
      status: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
      ip: req.ip,
    });
  });
  next();
};

export default logger;