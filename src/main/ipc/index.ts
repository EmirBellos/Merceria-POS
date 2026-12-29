import { registerAuthIpcHandlers } from './auth.ipc'
import { registerDbIpcHandlers } from './db.ipc'

/**
 * Punto único de registro de handlers IPC por dominio.
 * En fases futuras se agregarán aquí:
 * - registerSalesIpcHandlers()
 * - registerInventoryIpcHandlers()
 * - registerPromotionsIpcHandlers()
 * - registerPrintingIpcHandlers()
 * - registerReportsIpcHandlers()
 */
export function registerIpcHandlers(): void {
  registerDbIpcHandlers()
  registerAuthIpcHandlers()
}
