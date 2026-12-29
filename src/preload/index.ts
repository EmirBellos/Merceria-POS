import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc-channels'
import type {
  AuthStatusResult,
  CreateUserInput,
  LoginInput,
  PublicUser,
  SetupOwnerInput,
  ToggleUserActiveInput
} from '@shared/schemas/auth.schema'
import type { DbHealthcheckResult } from '@shared/schemas/db.schema'
import type { IpcResult } from '@shared/schemas/ipc.schema'

export interface PosApi {
  readonly db: {
    readonly healthcheck: () => Promise<DbHealthcheckResult>
  }
  readonly auth: {
    readonly status: () => Promise<IpcResult<AuthStatusResult>>
    readonly setupOwner: (input: SetupOwnerInput) => Promise<IpcResult<PublicUser>>
    readonly login: (input: LoginInput) => Promise<IpcResult<PublicUser>>
    readonly logout: () => Promise<IpcResult<{ readonly loggedOut: boolean }>>
  }
  readonly users: {
    readonly list: () => Promise<IpcResult<PublicUser[]>>
    readonly create: (input: CreateUserInput) => Promise<IpcResult<PublicUser>>
    readonly toggleActive: (input: ToggleUserActiveInput) => Promise<IpcResult<PublicUser>>
  }
}

const posApi: PosApi = {
  db: {
    healthcheck: () =>
      ipcRenderer.invoke(IPC_CHANNELS.DB_HEALTHCHECK) as Promise<DbHealthcheckResult>
  },
  auth: {
    status: () =>
      ipcRenderer.invoke(IPC_CHANNELS.AUTH_STATUS) as Promise<IpcResult<AuthStatusResult>>,
    setupOwner: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.AUTH_SETUP_OWNER, input) as Promise<
        IpcResult<PublicUser>
      >,
    login: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.AUTH_LOGIN, input) as Promise<IpcResult<PublicUser>>,
    logout: () =>
      ipcRenderer.invoke(IPC_CHANNELS.AUTH_LOGOUT) as Promise<
        IpcResult<{ readonly loggedOut: boolean }>
      >
  },
  users: {
    list: () =>
      ipcRenderer.invoke(IPC_CHANNELS.USERS_LIST) as Promise<IpcResult<PublicUser[]>>,
    create: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.USERS_CREATE, input) as Promise<
        IpcResult<PublicUser>
      >,
    toggleActive: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.USERS_TOGGLE_ACTIVE, input) as Promise<
        IpcResult<PublicUser>
      >
  }
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('posApi', posApi)
} else {
  // Fallback defensivo; la app exige siempre contextIsolation: true.
  throw new Error('contextIsolation debe estar habilitado en BrowserWindow')
}
