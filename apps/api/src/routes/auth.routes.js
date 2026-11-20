import { Router } from 'express';
import { z } from 'zod';
import { registerUser, loginUser } from '../services/auth.service.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/role.middleware.js';

const router = Router();

const LoginSchema = z.object({
  tenantId: z.string().uuid('tenantId must be a valid UUID'),
  email: z.string().email('Valid email required'),
  password: z.string().min(1, 'Password required'),
});

const CreateUserSchema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  role: z
    .enum(['owner', 'admin', 'manager', 'seller', 'storekeeper', 'accountant'])
    .optional()
    .default('seller'),
});

router.post('/login', async (req, res, next) => {
  try {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: parsed.error.errors,
      });
    }
    const { tenantId, email, password } = parsed.data;
    const authData = await loginUser(tenantId, email, password);
    res.status(200).json({ status: 'success', data: authData });
  } catch (error) {
    if (
      error.message === 'Invalid email or password' ||
      error.message === 'Account is inactive'
    ) {
      return res
        .status(401)
        .json({ status: 'error', message: 'Invalid email or password' });
    }
    next(error);
  }
});

router.post('/create-user', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const parsed = CreateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: parsed.error.errors,
      });
    }
    const { email, password, firstName, lastName, role } = parsed.data;
    const tenantId = req.user.tenantId;
    const newUser = await registerUser(tenantId, email, password, firstName, lastName, role);
    res.status(201).json({ status: 'success', data: newUser });
  } catch (error) {
    if (error.code === '23505') {
      return res
        .status(409)
        .json({ status: 'error', message: 'Email already exists for this business' });
    }
    next(error);
  }
});

export default router;