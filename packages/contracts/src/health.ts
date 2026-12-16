import { z } from 'zod';

export const dependencyStatusSchema = z.enum(['up', 'down']);

/** Body of `GET /health/ready`, for both the 200 and the 503 response. */
export const readinessReportSchema = z.object({
  status: z.enum(['ready', 'unavailable']),
  dependencies: z.object({
    database: dependencyStatusSchema,
    redis: dependencyStatusSchema,
  }),
});

export type DependencyStatus = z.infer<typeof dependencyStatusSchema>;
export type ReadinessReport = z.infer<typeof readinessReportSchema>;
