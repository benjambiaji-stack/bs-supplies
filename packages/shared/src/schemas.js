// Shared Zod schemas. Filled in properly in Milestone 2.
// This placeholder establishes the pattern: validation lives here,
// is imported by both API (to enforce) and web (to pre-validate forms).

import { z } from 'zod';

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  version: z.string(),
});