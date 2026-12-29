import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { app } from 'electron'
import { runMigrations } from './migrations'

const DB_FOLDER_NAME = 'data'
const DB_FILE_NAME = 'emaroa-pos.db'

let dbInstance: Database.Database | null = null
let resolvedDbPath: string | null = null

/**
 * Resuelve la ruta absoluta del archivo SQLite dentro de `app.getPath('userData')`.
 * Nunca se almacena dentro del directorio de instalación de la aplicación.
 */
export function getDatabasePath(): string {
  if (!resolvedDbPath) {
    const userDataDir = app.getPath('userData')
    resolvedDbPath = path.join(userDataDir, DB_FOLDER_NAME, DB_FILE_NAME)
  }
  return resolvedDbPath
}

/**
 * Inicializa la conexión singleton a SQLite, aplica los PRAGMAs recomendados
 * para operación offline-first segura y ejecuta las migraciones pendientes
 * (con respaldo previo `VACUUM INTO` si ya existían datos).
 */
export function initDatabase(): Database.Database {
  if (dbInstance) {
    return dbInstance
  }

  const dbPath = getDatabasePath()
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  const existedBeforeOpen = fs.existsSync(dbPath) && fs.statSync(dbPath).size > 0

  const db = new Database(dbPath)

  // Configuración obligatoria para POS local confiable
  db.pragma('journal_mode = WAL')
  db.pragma('synchronous = NORMAL')
  db.pragma('foreign_keys = ON')
  db.pragma('busy_timeout = 5000')
  db.pragma('temp_store = MEMORY')

  runMigrations(db, { dbPath, existedBeforeOpen })

  dbInstance = db
  return db
}

/**
 * Devuelve la instancia activa de SQLite (inicializándola si es necesario).
 */
export function getDatabase(): Database.Database {
  if (!dbInstance) {
    return initDatabase()
  }
  return dbInstance
}

/**
 * Cierra la conexión a SQLite de forma segura (ej. al cerrar la aplicación).
 */
export function closeDatabase(): void {
  if (!dbInstance) {
    return
  }

  try {
    dbInstance.pragma('wal_checkpoint(TRUNCATE)')
  } catch {
    // Si la base ya tiene un estado inconsistente o está cerrándose, continuar con close().
  } finally {
    dbInstance.close()
    dbInstance = null
  }
}
