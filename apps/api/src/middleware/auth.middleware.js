import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'temporary_dev_secret_do_not_use_in_production';

export const requireAuth = (req, res, next) => {
  // 1. Get the token from the Authorization header
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      status: 'error',
      message: 'Missing or invalid authorization header'
    });
  }

  // 2. Extract the token part
  const token = authHeader.split(' ')[1];

  try {
    // 3. Verify the token
    const decoded = jwt.verify(token, JWT_SECRET);

    // 4. Attach the user data (userId, tenantId, role) to the request
    req.user = decoded;

    // 5. Continue to the actual route
    next();
  } catch (error) {
    return res.status(401).json({
      status: 'error',
      message: 'Invalid or expired token'
    });
  }
};
