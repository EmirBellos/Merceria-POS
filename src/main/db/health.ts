import fs from 'node:fs'
import { app } from 'electron'
import {
  DbHealthcheckResultSchema,
  type DbHealthcheckResult
} from '@shared/schemas/db.schema'
import { getDatabase, getDatabasePath } from './connection'

interface MetaRow {
  key: string
  value: string
}

interface SqliteVersionRow {
  version: string
}

/**
 * Ejecuta una verificación real de conectividad e integridad básica sobre SQLite
 * leyendo metadatos de la tabla `app_meta`.
 */
export function getDbHealthcheck(): DbHealthcheckResult {
  const dbPath = getDatabasePath()
  const checkedAt = new Date().toISOString()

  try {
    const db = getDatabase()

    const metaRows = db
      .prepare(`SELECT key, value FROM app_meta WHERE key IN ('schema_version', 'app_name')`)
      .all() as MetaRow[]

    const metaMap = new Map(metaRows.map((row) => [row.key, row.value]))
    const schemaVersion = Number.parseInt(metaMap.get('schema_version') ?? '0', 10)
    const appName = metaMap.get('app_name') ?? 'EMAROA POS'

    const versionRow = db
      .prepare(`SELECT sqlite_version() AS version`)
      .get() as SqliteVersionRow

    const journalModeResult = db.pragma('journal_mode', { simple: true })
    const journalMode = String(journalModeResult)

    const dbSizeBytes = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0

    return DbHealthcheckResultSchema.parse({
      ok: true,
      status: 'connected',
      schemaVersion: Number.isFinite(schemaVersion) ? schemaVersion : 0,
      engineVersion: versionRow.version,
      journalMode,
      dbPath,
      dbSizeBytes,
      checkedAt,
      appName,
      appVersion: app.getVersion(),
      electronVersion: process.versions.electron,
      nodeVersion: process.versions.node
    })
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Error desconocido al consultar SQLite'

    return DbHealthcheckResultSchema.parse({
      ok: false,
      status: 'error',
      schemaVersion: 0,
      engineVersion: 'desconocida',
      journalMode: 'desconocido',
      dbPath,
      dbSizeBytes: 0,
      checkedAt,
      appName: 'EMAROA POS',
      appVersion: app.getVersion(),
      electronVersion: process.versions.electron,
      nodeVersion: process.versions.node,
      errorMessage
    })
  }
}
