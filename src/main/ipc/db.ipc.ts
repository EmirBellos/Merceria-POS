import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc-channels'
import { getDbHealthcheck } from '../db'

/**
 * Registra los handlers IPC del dominio de base de datos.
 */
export function registerDbIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.DB_HEALTHCHECK, () => {
    return getDbHealthcheck()
  })
}
