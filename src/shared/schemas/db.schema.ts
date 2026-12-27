import { z } from 'zod'

export const DbHealthStatusSchema = z.enum(['connected', 'error'])

export const DbHealthcheckResultSchema = z.object({
  ok: z.boolean(),
  status: DbHealthStatusSchema,
  schemaVersion: z.number().int().nonnegative(),
  engineVersion: z.string(),
  journalMode: z.string(),
  dbPath: z.string(),
  dbSizeBytes: z.number().int().nonnegative(),
  checkedAt: z.string().datetime(),
  appName: z.string(),
  appVersion: z.string(),
  electronVersion: z.string(),
  nodeVersion: z.string(),
  errorMessage: z.string().optional()
})

export type DbHealthStatus = z.infer<typeof DbHealthStatusSchema>
export type DbHealthcheckResult = z.infer<typeof DbHealthcheckResultSchema>
