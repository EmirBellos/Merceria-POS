/**
 * Catálogo centralizado de canales IPC.
 * Mantener aquí evita desincronización entre Main, Preload y Renderer.
 */
export const IPC_CHANNELS = {
  DB_HEALTHCHECK: 'db:healthcheck'
} as const

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]
