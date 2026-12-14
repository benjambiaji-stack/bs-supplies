import { z } from 'zod';

export const createProductSchema = z.object({
  sku: z.string().min(1, 'SKU is required').max(100),
  name: z.string().min(2, 'Product name is required').max(255),
  description: z.string().optional(),
  categoryId: z.string().uuid().optional().nullable(),
  brand: z.string().min(1, 'Brand is required').max(100),
  purchasePrice: z.number().min(0).default(0),
  sellingPrice: z.number().min(0).default(0),
  stockQuantity: z.number().int().min(0).default(0),
  isActive: z.boolean().optional().default(true),
  branchId: z.string().uuid().optional().nullable(),
});

export const updateProductSchema = createProductSchema.partial();

