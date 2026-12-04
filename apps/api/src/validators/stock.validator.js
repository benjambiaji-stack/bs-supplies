import { z } from 'zod';

export const adjustStockSchema = z.object({
  productId: z.string().uuid(),
  branchId: z.string().uuid().optional().nullable(),
  quantity: z.number().int().refine((v) => v !== 0, 'Quantity cannot be zero'),
  reason: z.string().max(500).optional().nullable(),
  reference: z.string().max(100).optional().nullable(),
  movementType: z.enum(['adjustment', 'purchase', 'return', 'damage']).default('adjustment'),
});
