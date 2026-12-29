import { ZodError } from 'zod'
import type { IpcResult } from '@shared/schemas/ipc.schema'
import { AuthError } from '../services/auth'

/**
 * Envuelve la ejecución de un handler IPC para devolver siempre un `IpcResult<T>`
 * tipado y predecible, sin exponer stack traces ni prefijos internos de Electron.
 */
export async function toIpcResult<T>(
  operation: () => T | Promise<T>
): Promise<IpcResult<T>> {
  try {
    const data = await operation()
    return { ok: true, data }
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        ok: false,
        error: {
          code: error.code,
          message: error.message
        }
      }
    }

    if (error instanceof ZodError) {
      const firstMessage =
        error.issues[0]?.message ?? 'Los datos enviados no son válidos.'
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: firstMessage
        }
      }
    }

    return {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message:
          error instanceof Error
            ? error.message
            : 'Ocurrió un error inesperado en el proceso principal.'
      }
    }
  }
}
