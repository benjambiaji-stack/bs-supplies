import { Router } from 'express';
import { createTenantSchema } from '../validators/tenant.validator.js';
import { createTenant } from '../repositories/tenant.repository.js';

const router = Router();

// POST /api/v1/tenants
// Register a new business
router.post('/', async (req, res, next) => {
  try {
    // 1. Validate the incoming data with Zod
    const validationResult = createTenantSchema.safeParse(req.body);

    if (!validationResult.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: validationResult.error.errors
      });
    }

    // 2. Create the tenant in the database
    const newTenant = await createTenant(validationResult.data.name);

    // 3. Send the success response
    res.status(201).json({
      status: 'success',
      data: newTenant
    });

  } catch (error) {
    // Pass any database errors to our global error handler
    next(error);
  }
});

export default router;
