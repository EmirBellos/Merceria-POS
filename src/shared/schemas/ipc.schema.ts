import { z } from 'zod'

export const IpcErrorCodeSchema = z.enum([
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'VALIDATION_ERROR',
  'SETUP_ALREADY_DONE',
  'INVALID_CREDENTIALS',
  'USER_INACTIVE',
  'CONFLICT',
  'CANNOT_DEACTIVATE_SELF',
  'LAST_ACTIVE_OWNER',
  'NOT_FOUND',
  'INTERNAL_ERROR'
])

export type IpcErrorCode = z.infer<typeof IpcErrorCodeSchema>

export const IpcErrorSchema = z.object({
  code: IpcErrorCodeSchema,
  message: z.string()
})

export type IpcError = z.infer<typeof IpcErrorSchema>

export type IpcResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: IpcError }

export function createIpcResultSchema<T extends z.ZodType>(dataSchema: T) {
  return z.discriminatedUnion('ok', [
    z.object({
      ok: z.literal(true),
      data: dataSchema
    }),
    z.object({
      ok: z.literal(false),
      error: IpcErrorSchema
    })
  ])
}
