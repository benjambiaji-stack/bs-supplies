import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().min(2, 'Category name is required').max(255),
  description: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});
