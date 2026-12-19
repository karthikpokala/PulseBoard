import mongoose from 'mongoose';
import { z } from 'zod';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../models/Incident.js';

const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), { message: 'Invalid service ID' });

export const createIncidentSchema = z.object({
  title: z.string().trim().min(4, 'Title must be at least 4 characters').max(140),
  summary: z.string().trim().min(8, 'Summary must be at least 8 characters').max(2000),
  serviceId: objectIdSchema,
  severity: z.enum(INCIDENT_SEVERITIES).default('sev3'),
  status: z.enum(INCIDENT_STATUSES).default('investigating'),
  assignee: z.string().trim().max(80).optional().default('Unassigned'),
  rootCause: z.string().trim().max(2000).optional().default(''),
});

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(4).max(140).optional(),
    summary: z.string().trim().min(8).max(2000).optional(),
    serviceId: objectIdSchema.optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    status: z.enum(INCIDENT_STATUSES).optional(),
    assignee: z.string().trim().max(80).optional(),
    rootCause: z.string().trim().max(2000).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one field to update',
  });

export const addIncidentUpdateSchema = z.object({
  status: z.enum(INCIDENT_STATUSES),
  message: z.string().trim().min(4, 'Update note must be at least 4 characters').max(600),
  rootCause: z.string().trim().max(2000).optional(),
});

export const listIncidentsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(INCIDENT_STATUSES).optional(),
  severity: z.enum(INCIDENT_SEVERITIES).optional(),
  serviceId: objectIdSchema.optional(),
  environment: z.enum(['production', 'staging', 'development']).optional(),
  sort: z.enum(['newest', 'oldest', 'severity', 'updated']).optional().default('newest'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});
