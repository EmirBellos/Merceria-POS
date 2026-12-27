import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc-channels'
import type { DbHealthcheckResult } from '@shared/schemas/db.schema'

export interface PosApi {
  readonly db: {
    readonly healthcheck: () => Promise<DbHealthcheckResult>
  }
}

const posApi: PosApi = {
  db: {
    healthcheck: () =>
      ipcRenderer.invoke(IPC_CHANNELS.DB_HEALTHCHECK) as Promise<DbHealthcheckResult>
  }
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('posApi', posApi)
} else {
  // Fallback defensivo; la app exige siempre contextIsolation: true.
  throw new Error('contextIsolation debe estar habilitado en BrowserWindow')
}
