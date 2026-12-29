import fs from 'node:fs'
import type Database from 'better-sqlite3'
import { createDatabaseBackupFromConnection } from './backup'
import { initialSchemaMigration, type Migration } from './migrations/001_initial_schema'

export type { Migration }

/**
 * Migración base (Fase 1) conservada para compatibilidad con bases existentes
 * que ya tengan `app_meta` en versión 1.
 */
const appMetaMigration: Migration = {
  version: 1,
  name: '000_create_app_meta',
  up: (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      ) STRICT;
    `)

    const upsertMeta = db.prepare(`
      INSERT OR IGNORE INTO app_meta (key, value)
      VALUES (@key, @value)
    `)

    upsertMeta.run({ key: 'app_name', value: 'EMAROA POS' })
    upsertMeta.run({ key: 'schema_version', value: '1' })
    upsertMeta.run({ key: 'initialized_at', value: new Date().toISOString() })
  }
}

/**
 * Registro ordenado e inmutable de migraciones de esquema.
 * Para futuras modificaciones, agrega un nuevo archivo numerado en
 * `src/main/db/migrations/` y regístralo al final de este arreglo.
 */
const MIGRATIONS: readonly Migration[] = [
  appMetaMigration,
  initialSchemaMigration
]

function ensureMigrationsTable(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    ) STRICT;
  `)
}

function getLegacySchemaVersion(db: Database.Database): number {
  const tableExists = db
    .prepare(
      `SELECT 1 AS found FROM sqlite_master WHERE type = 'table' AND name = 'app_meta'`
    )
    .get() as { found: number } | undefined

  if (!tableExists) {
    return 0
  }

  const row = db
    .prepare(`SELECT value FROM app_meta WHERE key = 'schema_version'`)
    .get() as { value: string } | undefined

  if (!row) {
    return 0
  }

  const parsed = Number.parseInt(row.value, 10)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
}

function getAppliedVersions(db: Database.Database): Set<number> {
  const rows = db
    .prepare(`SELECT version FROM schema_migrations`)
    .all() as { version: number }[]
  return new Set(rows.map((row) => row.version))
}

/**
 * Detecta si la base de datos ya existía en disco y contiene datos de usuario,
 * para decidir si debe realizarse un respaldo previo con `VACUUM INTO`.
 */
function hasExistingData(db: Database.Database, dbPath?: string): boolean {
  if (dbPath && !fs.existsSync(dbPath)) {
    return false
  }

  const tables = db
    .prepare(
      `SELECT name FROM sqlite_master
       WHERE type = 'table'
         AND name NOT LIKE 'sqlite_%'
         AND name != 'schema_migrations'`
    )
    .all() as { name: string }[]

  for (const { name } of tables) {
    const escapedName = name.replaceAll('"', '""')
    const hasRow = db.prepare(`SELECT 1 AS found FROM "${escapedName}" LIMIT 1`).get()
    if (hasRow) {
      return true
    }
  }

  return false
}

export interface RunMigrationsResult {
  readonly schemaVersion: number
  readonly appliedCount: number
  readonly backupPath: string | null
}

/**
 * Ejecuta todas las migraciones pendientes en transacciones atómicas.
 * Si el archivo `.db` ya existe con datos y hay migraciones pendientes,
 * crea antes un respaldo atómico con `VACUUM INTO` dentro de `userData/backups/`.
 */
export function runMigrations(
  db: Database.Database,
  options?: { dbPath?: string; existedBeforeOpen?: boolean }
): RunMigrationsResult {
  const legacyVersion = getLegacySchemaVersion(db)
  const hadDataBeforeMigrations =
    (options?.existedBeforeOpen ?? true) && hasExistingData(db, options?.dbPath)

  ensureMigrationsTable(db)

  // Si la BD proviene de Fase 1 (app_meta v1 sin tabla schema_migrations), registrar v1.
  const appliedVersions = getAppliedVersions(db)
  if (legacyVersion >= 1 && !appliedVersions.has(1)) {
    db.prepare(
      `INSERT OR IGNORE INTO schema_migrations (version, name) VALUES (1, ?)`
    ).run(appMetaMigration.name)
    appliedVersions.add(1)
  }

  const pending = MIGRATIONS.filter((migration) => !appliedVersions.has(migration.version))

  if (pending.length === 0) {
    const latestVersion = Math.max(0, legacyVersion, ...appliedVersions)
    return {
      schemaVersion: latestVersion,
      appliedCount: 0,
      backupPath: null
    }
  }

  let backupPath: string | null = null
  if (hadDataBeforeMigrations) {
    const firstPending = pending[0]
    const label = firstPending ? `pre-v${firstPending.version}` : 'pre-migration'
    backupPath = createDatabaseBackupFromConnection(db, { label })
  }

  const applyMigration = db.transaction((migration: Migration) => {
    migration.up(db)

    db.prepare(
      `INSERT INTO schema_migrations (version, name) VALUES (@version, @name)`
    ).run({
      version: migration.version,
      name: migration.name
    })

    db.prepare(`
      INSERT INTO app_meta (key, value, updated_at)
      VALUES ('schema_version', @version, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        updated_at = excluded.updated_at
    `).run({ version: String(migration.version) })

    db.pragma(`user_version = ${migration.version}`)
  })

  let currentVersion = Math.max(0, legacyVersion, ...appliedVersions)
  for (const migration of pending) {
    applyMigration(migration)
    currentVersion = migration.version
  }

  return {
    schemaVersion: currentVersion,
    appliedCount: pending.length,
    backupPath
  }
}
