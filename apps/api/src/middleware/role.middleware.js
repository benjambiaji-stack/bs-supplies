export const requireAdmin = (req, res, next) => {
  // req.user is set by the requireAuth middleware
  if (req.user && (req.user.role === 'owner' || req.user.role === 'admin')) {
    next(); // User is an admin/owner, allow access
  } else {
    res.status(403).json({
      status: 'error',
      message: 'Access denied. Only administrators can perform this action.'
    });
  }
};
