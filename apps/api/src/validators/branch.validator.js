import { z } from 'zod';

export const createBranchSchema = z.object({
  name: z.string().min(2).max(255),
  code: z.string().min(1).max(30),
  address: z.string().optional().nullable(),
  phone: z.string().max(30).optional().nullable(),
  email: z.string().email().optional().nullable(),
  isActive: z.boolean().optional().default(true),
  isDefault: z.boolean().optional().default(false),
  logoUrl: z.string().max(255).optional().nullable(),
});

export const updateBranchSchema = createBranchSchema.partial();

