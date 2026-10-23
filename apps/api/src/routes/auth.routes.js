import { Router } from 'express';
import { registerUser, loginUser } from '../services/auth.service.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/role.middleware.js';

const router = Router();

// POST /api/v1/auth/register (Public)
router.post('/register', async (req, res, next) => {
  try {
    const { tenantId, email, password, firstName, lastName } = req.body;
    if (!tenantId || !email || !password) {
      return res.status(400).json({ status: 'error', message: 'Missing required fields' });
    }
    const newUser = await registerUser(tenantId, email, password, firstName, lastName);
    res.status(201).json({ status: 'success', data: newUser });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ status: 'error', message: 'Email already exists for this business' });
    }
    next(error);
  }
});

// POST /api/v1/auth/login (Public)
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const authData = await loginUser(email, password);
    res.status(200).json({ status: 'success', data: authData });
  } catch (error) {
    if (error.message === 'Invalid email or password') {
      return res.status(401).json({ status: 'error', message: error.message });
    }
    next(error);
  }
});

// POST /api/v1/auth/create-user (Admin only)
router.post('/create-user', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const { email, password, firstName, lastName, role } = req.body;

    if (!email || !password) {
      return res.status(400).json({ status: 'error', message: 'Email and password are required' });
    }

    const newUser = await registerUser(tenantId, email, password, firstName, lastName, role || 'seller');
    res.status(201).json({ status: 'success', data: newUser });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ status: 'error', message: 'Email already exists for this business' });
    }
    next(error);
  }
});

export default router;
