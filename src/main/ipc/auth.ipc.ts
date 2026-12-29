import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc-channels'
import {
  CreateUserInputSchema,
  LoginInputSchema,
  SetupOwnerInputSchema,
  ToggleUserActiveInputSchema
} from '@shared/schemas/auth.schema'
import {
  createUser,
  getAuthStatus,
  listUsers,
  login,
  logout,
  setupOwner,
  toggleUserActive
} from '../services/auth'
import { toIpcResult } from './result'

/**
 * Registra los handlers IPC de autenticación y gestión de usuarios.
 * Todas las validaciones de entrada (Zod) y autorizaciones por rol (`requireRole`)
 * ocurren exclusivamente en el proceso Main.
 */
export function registerAuthIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.AUTH_STATUS, () => {
    return toIpcResult(() => getAuthStatus())
  })

  ipcMain.handle(IPC_CHANNELS.AUTH_SETUP_OWNER, (_event, rawInput: unknown) => {
    return toIpcResult(() => {
      const input = SetupOwnerInputSchema.parse(rawInput)
      return setupOwner(input)
    })
  })

  ipcMain.handle(IPC_CHANNELS.AUTH_LOGIN, (_event, rawInput: unknown) => {
    return toIpcResult(() => {
      const input = LoginInputSchema.parse(rawInput)
      return login(input)
    })
  })

  ipcMain.handle(IPC_CHANNELS.AUTH_LOGOUT, () => {
    return toIpcResult(() => {
      logout()
      return { loggedOut: true }
    })
  })

  ipcMain.handle(IPC_CHANNELS.USERS_LIST, () => {
    return toIpcResult(() => listUsers())
  })

  ipcMain.handle(IPC_CHANNELS.USERS_CREATE, (_event, rawInput: unknown) => {
    return toIpcResult(() => {
      const input = CreateUserInputSchema.parse(rawInput)
      return createUser(input)
    })
  })

  ipcMain.handle(IPC_CHANNELS.USERS_TOGGLE_ACTIVE, (_event, rawInput: unknown) => {
    return toIpcResult(() => {
      const input = ToggleUserActiveInputSchema.parse(rawInput)
      return toggleUserActive(input)
    })
  })
}
