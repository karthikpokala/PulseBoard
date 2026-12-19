import { z } from 'zod';
import { SERVICE_ENVIRONMENTS, SERVICE_STATUSES } from '../models/Service.js';

const httpUrlField = z
  .string()
  .trim()
  .max(300)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Must be a valid http:// or https:// URL' }
  );

export const createServiceSchema = z.object({
  name: z.string().trim().min(2, 'Service name must be at least 2 characters').max(80),
  environment: z.enum(SERVICE_ENVIRONMENTS).default('production'),
  owner: z.string().trim().min(2, 'Owner must be at least 2 characters').max(80).default('Platform Team'),
  description: z.string().trim().max(300).optional().default(''),
  repoUrl: httpUrlField.optional().default(''),
  healthUrl: httpUrlField.optional().default(''),
  status: z.enum(['operational', 'maintenance']).optional().default('operational'),
  maintenanceNote: z.string().trim().max(240).optional().default(''),
});

export const updateServiceSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    environment: z.enum(SERVICE_ENVIRONMENTS).optional(),
    owner: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(300).optional(),
    repoUrl: httpUrlField.optional(),
    healthUrl: httpUrlField.optional(),
    status: z.enum(SERVICE_STATUSES).optional(),
    maintenanceNote: z.string().trim().max(240).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one field to update',
  });

export const listServicesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  environment: z.enum(SERVICE_ENVIRONMENTS).optional(),
  status: z.enum(SERVICE_STATUSES).optional(),
});
