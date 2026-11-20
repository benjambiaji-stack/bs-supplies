export const ADMIN_ROLES = new Set(['owner', 'admin']);

export const requireAdmin = (req, res, next) => {
  if (req.user && ADMIN_ROLES.has(req.user.role)) {
    return next();
  }
  return res.status(403).json({
    status: 'error',
    message: 'Access denied. Administrator role required.',
  });
};

export const requireRole = (...roles) => (req, res, next) => {
  if (req.user && roles.includes(req.user.role)) {
    return next();
  }
  return res.status(403).json({
    status: 'error',
    message: `Access denied. Required role: ${roles.join(' or ')}.`,
  });
};