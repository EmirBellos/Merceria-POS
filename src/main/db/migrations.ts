import type Database from 'better-sqlite3'

export interface Migration {
  version: number
  name: string
  up: (db: Database.Database) => void
}

/**
 * Registro ordenado e inmutable de migraciones de esquema.
 *
 * Convenciones para futuras fases (mercería con soporte decimal y promociones):
 * - Cantidades/metros: enteros escalados (ej. `quantity_milli INTEGER` donde 1000 = 1.000 m/u)
 *   para evitar errores de redondeo de punto flotante IEEE-754.
 * - Precios/importes: enteros en unidad mínima (ej. centavos `INTEGER`).
 */
const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'create_app_meta',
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
]

function getCurrentSchemaVersion(db: Database.Database): number {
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

/**
 * Ejecuta todas las migraciones pendientes en transacciones atómicas.
 * Actualiza tanto `app_meta.schema_version` como `PRAGMA user_version`.
 */
export function runMigrations(db: Database.Database): number {
  let currentVersion = getCurrentSchemaVersion(db)
  const pending = MIGRATIONS.filter((migration) => migration.version > currentVersion)

  if (pending.length === 0) {
    return currentVersion
  }

  const applyMigration = db.transaction((migration: Migration) => {
    migration.up(db)

    db.prepare(`
      INSERT INTO app_meta (key, value, updated_at)
      VALUES ('schema_version', @version, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        updated_at = excluded.updated_at
    `).run({ version: String(migration.version) })

    db.pragma(`user_version = ${migration.version}`)
  })

  for (const migration of pending) {
    applyMigration(migration)
    currentVersion = migration.version
  }

  return currentVersion
}
