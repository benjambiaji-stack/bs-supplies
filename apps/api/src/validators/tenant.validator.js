import { z } from 'zod';

// Define the schema for what a valid tenant creation request looks like
export const createTenantSchema = z.object({
  name: z.string().min(2, 'Business name must be at least 2 characters').max(255),
});
