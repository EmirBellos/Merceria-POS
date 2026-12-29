import crypto from 'node:crypto'
import type {
  AuthStatusResult,
  CreateUserInput,
  IpcErrorCode,
  LoginInput,
  PublicUser,
  SetupOwnerInput,
  ToggleUserActiveInput,
  UserRole
} from '@shared/index'
import {
  CreateUserInputSchema,
  LoginInputSchema,
  PublicUserSchema,
  SetupOwnerInputSchema,
  ToggleUserActiveInputSchema
} from '@shared/schemas/auth.schema'
import { getDatabase } from '../db'

const SCRYPT_N = 16384
const SCRYPT_R = 8
const SCRYPT_P = 1
const SCRYPT_KEYLEN = 64
const SALT_BYTES = 16
const MAX_MEM = 32 * 1024 * 1024

// Hash ficticio con los mismos parámetros para mitigar diferencias de tiempo si el usuario no existe.
const DUMMY_HASH = `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${Buffer.alloc(SALT_BYTES).toString('base64')}$${Buffer.alloc(SCRYPT_KEYLEN).toString('base64')}`

interface UserRow {
  id: number
  name: string
  username: string
  credential_hash: string
  role: UserRole
  is_active: number
  created_at: string
  updated_at: string
}

type PublicUserRow = Omit<UserRow, 'credential_hash'>

interface ActiveSession {
  readonly userId: number
  readonly role: UserRole
  readonly loggedInAt: string
}

/**
 * Error controlado del dominio de autenticación y autorización.
 */
export class AuthError extends Error {
  readonly code: IpcErrorCode

  constructor(code: IpcErrorCode, message: string) {
    super(message)
    this.name = 'AuthError'
    this.code = code
  }
}

/**
 * Sesión activa en memoria EXCLUSIVAMENTE dentro del proceso Main.
 * El Renderer nunca puede enviar ni falsificar el rol activo.
 */
let activeSession: ActiveSession | null = null

function deriveScryptKey(
  secret: string,
  salt: Buffer,
  keylen: number,
  options: crypto.ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(secret, salt, keylen, options, (error, derivedKey) => {
      if (error) {
        reject(error)
        return
      }
      resolve(derivedKey)
    })
  })
}

export async function hashCredential(credential: string): Promise<string> {
  const salt = crypto.randomBytes(SALT_BYTES)
  const derived = await deriveScryptKey(credential, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: MAX_MEM
  })

  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('base64')}$${derived.toString('base64')}`
}

export async function verifyCredential(
  credential: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split('$')
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false
  }

  const n = Number.parseInt(parts[1] ?? '', 10)
  const r = Number.parseInt(parts[2] ?? '', 10)
  const p = Number.parseInt(parts[3] ?? '', 10)
  const saltB64 = parts[4]
  const expectedB64 = parts[5]

  if (
    !Number.isFinite(n) ||
    !Number.isFinite(r) ||
    !Number.isFinite(p) ||
    !saltB64 ||
    !expectedB64
  ) {
    return false
  }

  const salt = Buffer.from(saltB64, 'base64')
  const expected = Buffer.from(expectedB64, 'base64')
  if (salt.length === 0 || expected.length === 0) {
    return false
  }

  const actual = await deriveScryptKey(credential, salt, expected.length, {
    N: n,
    r,
    p,
    maxmem: MAX_MEM
  })

  if (actual.length !== expected.length) {
    return false
  }

  return crypto.timingSafeEqual(actual, expected)
}

function mapRowToPublicUser(row: PublicUserRow): PublicUser {
  return PublicUserSchema.parse({
    id: row.id,
    name: row.name,
    username: row.username,
    role: row.role,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  })
}

function findPublicUserById(userId: number): PublicUserRow | undefined {
  const db = getDatabase()
  return db
    .prepare(
      `SELECT id, name, username, role, is_active, created_at, updated_at
       FROM users
       WHERE id = ?`
    )
    .get(userId) as PublicUserRow | undefined
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'SQLITE_CONSTRAINT_UNIQUE'
  )
}

/**
 * Obtiene el usuario de la sesión activa revalidándolo contra SQLite.
 * Si el usuario fue eliminado o desactivado, limpia la sesión automáticamente.
 */
export function getCurrentSessionUser(): PublicUser | null {
  if (!activeSession) {
    return null
  }

  const row = findPublicUserById(activeSession.userId)
  if (!row || row.is_active !== 1) {
    activeSession = null
    return null
  }

  return mapRowToPublicUser(row)
}

/**
 * Guard de autorización para proteger handlers IPC en el proceso Main.
 * Valida la sesión activa en memoria y confirma su estado y rol actual en SQLite.
 */
export function requireRole(allowedRoles: readonly UserRole[]): PublicUser {
  const user = getCurrentSessionUser()
  if (!user) {
    throw new AuthError(
      'UNAUTHENTICATED',
      'Debes iniciar sesión para realizar esta acción.'
    )
  }

  if (!allowedRoles.includes(user.role)) {
    throw new AuthError(
      'FORBIDDEN',
      'No tienes permisos suficientes para realizar esta acción.'
    )
  }

  return user
}

export function getAuthStatus(): AuthStatusResult {
  const db = getDatabase()
  const ownerRow = db
    .prepare(`SELECT COUNT(*) AS count FROM users WHERE role = 'OWNER'`)
    .get() as { count: number }

  return {
    needsSetup: ownerRow.count === 0,
    user: getCurrentSessionUser()
  }
}

/**
 * Crea la cuenta inicial de Dueña únicamente si no existen usuarios previos en la BD.
 */
export async function setupOwner(rawInput: SetupOwnerInput): Promise<PublicUser> {
  const input = SetupOwnerInputSchema.parse(rawInput)
  const db = getDatabase()

  const existingCount = (
    db.prepare(`SELECT COUNT(*) AS count FROM users`).get() as { count: number }
  ).count
  if (existingCount > 0) {
    throw new AuthError(
      'SETUP_ALREADY_DONE',
      'La configuración inicial ya fue realizada; existen usuarios registrados.'
    )
  }

  const credentialHash = await hashCredential(input.password)

  const insertOwner = db.transaction(() => {
    const countInsideTx = (
      db.prepare(`SELECT COUNT(*) AS count FROM users`).get() as { count: number }
    ).count
    if (countInsideTx > 0) {
      throw new AuthError(
        'SETUP_ALREADY_DONE',
        'La configuración inicial ya fue realizada; existen usuarios registrados.'
      )
    }

    const info = db
      .prepare(
        `INSERT INTO users (name, username, credential_hash, role, is_active)
         VALUES (@name, @username, @credentialHash, 'OWNER', 1)`
      )
      .run({
        name: input.name,
        username: input.username,
        credentialHash
      })

    const createdId = Number(info.lastInsertRowid)
    const row = findPublicUserById(createdId)
    if (!row) {
      throw new AuthError('INTERNAL_ERROR', 'No se pudo recuperar la cuenta creada.')
    }
    return mapRowToPublicUser(row)
  })

  const user = insertOwner()
  activeSession = {
    userId: user.id,
    role: user.role,
    loggedInAt: new Date().toISOString()
  }
  return user
}

export async function login(rawInput: LoginInput): Promise<PublicUser> {
  const input = LoginInputSchema.parse(rawInput)
  const db = getDatabase()

  const row = db
    .prepare(
      `SELECT id, name, username, credential_hash, role, is_active, created_at, updated_at
       FROM users
       WHERE username = ?`
    )
    .get(input.username) as UserRow | undefined

  if (!row) {
    await verifyCredential(input.credential, DUMMY_HASH)
    throw new AuthError('INVALID_CREDENTIALS', 'Usuario o credencial incorrectos.')
  }

  const isValid = await verifyCredential(input.credential, row.credential_hash)
  if (!isValid) {
    throw new AuthError('INVALID_CREDENTIALS', 'Usuario o credencial incorrectos.')
  }

  if (row.is_active !== 1) {
    throw new AuthError(
      'USER_INACTIVE',
      'Esta cuenta está desactivada. Contacta a la Dueña.'
    )
  }

  const user = mapRowToPublicUser(row)
  activeSession = {
    userId: user.id,
    role: user.role,
    loggedInAt: new Date().toISOString()
  }
  return user
}

export function logout(): void {
  activeSession = null
}

export function listUsers(): PublicUser[] {
  requireRole(['OWNER'])
  const db = getDatabase()
  const rows = db
    .prepare(
      `SELECT id, name, username, role, is_active, created_at, updated_at
       FROM users
       ORDER BY CASE role WHEN 'OWNER' THEN 0 ELSE 1 END, name COLLATE NOCASE ASC`
    )
    .all() as PublicUserRow[]

  return rows.map(mapRowToPublicUser)
}

export async function createUser(rawInput: CreateUserInput): Promise<PublicUser> {
  requireRole(['OWNER'])
  const input = CreateUserInputSchema.parse(rawInput)
  const credentialHash = await hashCredential(input.credential)
  const db = getDatabase()

  try {
    const info = db
      .prepare(
        `INSERT INTO users (name, username, credential_hash, role, is_active)
         VALUES (@name, @username, @credentialHash, @role, 1)`
      )
      .run({
        name: input.name,
        username: input.username,
        credentialHash,
        role: input.role
      })

    const createdId = Number(info.lastInsertRowid)
    const row = findPublicUserById(createdId)
    if (!row) {
      throw new AuthError('INTERNAL_ERROR', 'No se pudo recuperar el usuario creado.')
    }
    return mapRowToPublicUser(row)
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new AuthError(
        'CONFLICT',
        `Ya existe una cuenta con el usuario "${input.username}".`
      )
    }
    throw error
  }
}

export function toggleUserActive(rawInput: ToggleUserActiveInput): PublicUser {
  const actor = requireRole(['OWNER'])
  const input = ToggleUserActiveInputSchema.parse(rawInput)
  const db = getDatabase()

  if (actor.id === input.userId && !input.isActive) {
    throw new AuthError(
      'CANNOT_DEACTIVATE_SELF',
      'No puedes desactivar tu propia cuenta.'
    )
  }

  const target = findPublicUserById(input.userId)
  if (!target) {
    throw new AuthError('NOT_FOUND', 'El usuario seleccionado no existe.')
  }

  if (target.role === 'OWNER' && !input.isActive) {
    const activeOwners = (
      db
        .prepare(
          `SELECT COUNT(*) AS count FROM users WHERE role = 'OWNER' AND is_active = 1`
        )
        .get() as { count: number }
    ).count
    if (activeOwners <= 1) {
      throw new AuthError(
        'LAST_ACTIVE_OWNER',
        'No se puede desactivar la única cuenta de Dueña activa.'
      )
    }
  }

  db.prepare(
    `UPDATE users
     SET is_active = @isActive,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = @userId`
  ).run({
    userId: input.userId,
    isActive: input.isActive ? 1 : 0
  })

  const updated = findPublicUserById(input.userId)
  if (!updated) {
    throw new AuthError('INTERNAL_ERROR', 'No se pudo leer el usuario actualizado.')
  }
  return mapRowToPublicUser(updated)
}
