import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'
import { getDatabase } from './connection'

const BACKUPS_FOLDER_NAME = 'backups'

function formatTimestampForFilename(date: Date): string {
  return date.toISOString().replaceAll(':', '-').replace(/\.\d{3}Z$/, 'Z')
}

function escapeSqlStringLiteral(value: string): string {
  return value.replaceAll("'", "''")
}

export function getDefaultBackupsDir(): string {
  return path.join(app.getPath('userData'), BACKUPS_FOLDER_NAME)
}

/**
 * Crea un respaldo consistente en caliente usando `VACUUM INTO`.
 * Es seguro ejecutarlo mientras la base opera en modo WAL.
 *
 * Nota: en fases posteriores se conectará a un handler IPC y/o respaldo automático
 * al cierre de turno y por correo.
 */
export function createDatabaseBackup(targetPath?: string): string {
  const db = getDatabase()
  const resolvedTarget =
    targetPath ??
    path.join(
      getDefaultBackupsDir(),
      `emaroa-pos-${formatTimestampForFilename(new Date())}.db`
    )

  if (fs.existsSync(resolvedTarget)) {
    throw new Error(`El archivo de respaldo ya existe: ${resolvedTarget}`)
  }

  fs.mkdirSync(path.dirname(resolvedTarget), { recursive: true })

  const escapedPath = escapeSqlStringLiteral(resolvedTarget)
  db.exec(`VACUUM INTO '${escapedPath}'`)

  return resolvedTarget
}
