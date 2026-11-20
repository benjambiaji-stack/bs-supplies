import { z } from 'zod';

export const LoginSchema = z.object({
  tenantId: z.string().uuid(),
  email: z.string().email(),
  password: z.string().min(1),
});

export const HealthResponseSchema = z.object({
  status: z.literal('success'),
  message: z.string(),
});