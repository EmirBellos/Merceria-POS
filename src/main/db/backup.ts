import fs from 'node:fs'
import path from 'node:path'
import type Database from 'better-sqlite3'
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
 * Crea un respaldo atómico consistente usando `VACUUM INTO` a partir de una
 * conexión SQLite ya abierta. Es seguro en modo WAL.
 */
export function createDatabaseBackupFromConnection(
  db: Database.Database,
  options?: { targetPath?: string; label?: string }
): string {
  const safeLabel = options?.label ? `-${options.label}` : ''
  const resolvedTarget =
    options?.targetPath ??
    path.join(
      getDefaultBackupsDir(),
      `emaroa-pos${safeLabel}-${formatTimestampForFilename(new Date())}.db`
    )

  if (fs.existsSync(resolvedTarget)) {
    throw new Error(`El archivo de respaldo ya existe: ${resolvedTarget}`)
  }

  fs.mkdirSync(path.dirname(resolvedTarget), { recursive: true })

  const escapedPath = escapeSqlStringLiteral(resolvedTarget)
  db.exec(`VACUUM INTO '${escapedPath}'`)

  return resolvedTarget
}

/**
 * Crea un respaldo consistente en caliente usando la conexión singleton activa.
 */
export function createDatabaseBackup(targetPath?: string): string {
  return createDatabaseBackupFromConnection(getDatabase(), { targetPath })
}
