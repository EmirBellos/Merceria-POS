/**
 * Catálogo centralizado de canales IPC.
 * Mantener aquí evita desincronización entre Main, Preload y Renderer.
 */
export const IPC_CHANNELS = {
  DB_HEALTHCHECK: 'db:healthcheck',
  AUTH_STATUS: 'auth:status',
  AUTH_SETUP_OWNER: 'auth:setupOwner',
  AUTH_LOGIN: 'auth:login',
  AUTH_LOGOUT: 'auth:logout',
  USERS_LIST: 'users:list',
  USERS_CREATE: 'users:create',
  USERS_TOGGLE_ACTIVE: 'users:toggleActive'
} as const

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]
