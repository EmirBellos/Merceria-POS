import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  Database,
  FolderOpen,
  Layers,
  LogOut,
  Power,
  RefreshCw,
  Shield,
  UserPlus,
  Users,
  XCircle
} from 'lucide-react'
import type { PublicUser, UserRole } from '@shared/schemas/auth.schema'
import {
  DbHealthcheckResultSchema,
  type DbHealthcheckResult
} from '@shared/schemas/db.schema'

interface DashboardScreenProps {
  currentUser: PublicUser
  onLogout: () => void
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }
  const kb = bytes / 1024
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`
  }
  return `${(kb / 1024).toFixed(2)} MB`
}

function roleLabel(role: UserRole): string {
  return role === 'OWNER' ? 'Dueña' : 'Empleada'
}

export function DashboardScreen({ currentUser, onLogout }: DashboardScreenProps) {
  const isOwner = currentUser.role === 'OWNER'

  const [health, setHealth] = useState<DbHealthcheckResult | null>(null)
  const [healthError, setHealthError] = useState<string | null>(null)
  const [loadingHealth, setLoadingHealth] = useState(true)

  const [users, setUsers] = useState<PublicUser[]>([])
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [usersError, setUsersError] = useState<string | null>(null)
  const [usersSuccess, setUsersSuccess] = useState<string | null>(null)

  const [newName, setNewName] = useState('')
  const [newUsername, setNewUsername] = useState('')
  const [newRole, setNewRole] = useState<UserRole>('EMPLOYEE')
  const [newCredential, setNewCredential] = useState('')
  const [creatingUser, setCreatingUser] = useState(false)
  const [togglingUserId, setTogglingUserId] = useState<number | null>(null)

  const fetchHealth = useCallback(async () => {
    setLoadingHealth(true)
    setHealthError(null)
    try {
      const raw = await window.posApi.db.healthcheck()
      const parsed = DbHealthcheckResultSchema.parse(raw)
      setHealth(parsed)
    } catch (error) {
      setHealthError(
        error instanceof Error ? error.message : 'Error al ejecutar db:healthcheck'
      )
    } finally {
      setLoadingHealth(false)
    }
  }, [])

  const fetchUsers = useCallback(async () => {
    if (!isOwner) {
      return
    }
    setLoadingUsers(true)
    setUsersError(null)
    try {
      const response = await window.posApi.users.list()
      if (!response.ok) {
        setUsersError(response.error.message)
        return
      }
      setUsers(response.data)
    } catch (error) {
      setUsersError(
        error instanceof Error ? error.message : 'Error al cargar la lista de usuarios.'
      )
    } finally {
      setLoadingUsers(false)
    }
  }, [isOwner])

  useEffect(() => {
    void fetchHealth()
    if (isOwner) {
      void fetchUsers()
    }
  }, [fetchHealth, fetchUsers, isOwner])

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setUsersError(null)
    setUsersSuccess(null)
    setCreatingUser(true)

    try {
      const response = await window.posApi.users.create({
        name: newName,
        username: newUsername,
        role: newRole,
        credential: newCredential
      })

      if (!response.ok) {
        setUsersError(response.error.message)
        return
      }

      setUsersSuccess(`Cuenta "${response.data.username}" creada correctamente.`)
      setNewName('')
      setNewUsername('')
      setNewCredential('')
      setNewRole('EMPLOYEE')
      await fetchUsers()
    } catch (error) {
      setUsersError(
        error instanceof Error ? error.message : 'No se pudo crear el usuario.'
      )
    } finally {
      setCreatingUser(false)
    }
  }

  async function handleToggleActive(user: PublicUser) {
    setUsersError(null)
    setUsersSuccess(null)
    setTogglingUserId(user.id)

    try {
      const response = await window.posApi.users.toggleActive({
        userId: user.id,
        isActive: !user.isActive
      })

      if (!response.ok) {
        setUsersError(response.error.message)
        return
      }

      setUsersSuccess(
        `Usuario "${response.data.username}" ${
          response.data.isActive ? 'activado' : 'desactivado'
        }.`
      )
      await fetchUsers()
    } catch (error) {
      setUsersError(
        error instanceof Error ? error.message : 'No se pudo actualizar el estado del usuario.'
      )
    } finally {
      setTogglingUserId(null)
    }
  }

  async function handleLogoutClick() {
    await window.posApi.auth.logout()
    onLogout()
  }

  return (
    <div className="min-h-full bg-slate-950 text-slate-100 p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 px-6 py-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                EMAROA POS
              </h1>
              <p className="text-xs text-slate-400">
                Fase 2 · Panel temporal (esquema completo + autenticación y roles)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-white">{currentUser.name}</p>
              <div className="flex items-center justify-end gap-2">
                <span className="font-mono text-[11px] text-slate-400">
                  @{currentUser.username}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${
                    isOwner
                      ? 'bg-amber-500/15 text-amber-300 ring-amber-500/30'
                      : 'bg-sky-500/15 text-sky-300 ring-sky-500/30'
                  }`}
                >
                  <Shield className="h-3 w-3" />
                  {roleLabel(currentUser.role)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleLogoutClick()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Cerrar sesión
            </button>
          </div>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6 shadow-xl">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Database
                className={`h-5 w-5 ${
                  health?.ok ? 'text-emerald-400' : 'text-amber-400'
                }`}
              />
              <h2 className="text-sm font-semibold text-white">
                Estado de la base de datos (db:healthcheck)
              </h2>
            </div>

            <button
              type="button"
              onClick={() => void fetchHealth()}
              disabled={loadingHealth}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingHealth ? 'animate-spin' : ''}`}
              />
              Refrescar
            </button>
          </div>

          {healthError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-950/40 p-3 text-xs text-rose-200">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{healthError}</span>
            </div>
          )}

          {health && health.ok && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <span>SQLite conectado y migraciones al día</span>
              </div>

              <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                <DetailItem label="Versión de esquema" value={`v${health.schemaVersion}`} />
                <DetailItem label="Motor SQLite" value={`SQLite ${health.engineVersion}`} />
                <DetailItem label="Modo journal" value={health.journalMode.toUpperCase()} />
                <DetailItem label="Tamaño" value={formatBytes(health.dbSizeBytes)} />
                <DetailItem label="Electron" value={health.electronVersion} />
                <DetailItem label="Node.js" value={health.nodeVersion} />
              </dl>

              <div className="flex items-start gap-2 rounded-lg border border-slate-800/80 bg-slate-950/70 p-3">
                <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                    Ubicación (.db en userData)
                  </p>
                  <p className="mt-0.5 break-all font-mono text-xs text-slate-200">
                    {health.dbPath}
                  </p>
                </div>
              </div>
            </div>
          )}

          {health && !health.ok && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-950/40 p-3 text-xs text-rose-200">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{health.errorMessage ?? 'Error desconocido al verificar la BD.'}</span>
            </div>
          )}
        </section>

        {isOwner ? (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6 shadow-xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-emerald-400" />
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Gestión de usuarios (solo Dueña)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Crea cuentas de empleada con PIN de 4 a 6 dígitos o administra su acceso.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void fetchUsers()}
                disabled={loadingUsers}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingUsers ? 'animate-spin' : ''}`}
                />
                Actualizar lista
              </button>
            </div>

            {usersError && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-950/40 p-3 text-xs text-rose-200">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{usersError}</span>
              </div>
            )}

            {usersSuccess && (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/35 p-3 text-xs text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{usersSuccess}</span>
              </div>
            )}

            <form
              onSubmit={(event) => void handleCreateUser(event)}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-2 lg:grid-cols-5"
            >
              <input
                type="text"
                required
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder="Nombre completo"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="text"
                required
                value={newUsername}
                onChange={(event) => setNewUsername(event.target.value.toLowerCase())}
                placeholder="Usuario (ej. ana)"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <select
                value={newRole}
                onChange={(event) => {
                  setNewRole(event.target.value as UserRole)
                  setNewCredential('')
                }}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                <option value="EMPLOYEE">Empleada (PIN)</option>
                <option value="OWNER">Dueña (Contraseña)</option>
              </select>
              <input
                type="password"
                required
                inputMode={newRole === 'EMPLOYEE' ? 'numeric' : 'text'}
                maxLength={newRole === 'EMPLOYEE' ? 6 : 128}
                value={newCredential}
                onChange={(event) => {
                  const val = event.target.value
                  setNewCredential(
                    newRole === 'EMPLOYEE' ? val.replace(/\D/g, '').slice(0, 6) : val
                  )
                }}
                placeholder={
                  newRole === 'EMPLOYEE' ? 'PIN (4-6 dígitos)' : 'Contraseña (min 8)'
                }
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={creatingUser}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {creatingUser ? 'Guardando...' : 'Crear cuenta'}
              </button>
            </form>

            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/90 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Nombre</th>
                    <th className="px-4 py-2.5 font-medium">Usuario</th>
                    <th className="px-4 py-2.5 font-medium">Rol</th>
                    <th className="px-4 py-2.5 font-medium">Estado</th>
                    <th className="px-4 py-2.5 font-medium text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-slate-950/40">
                  {users.map((user) => {
                    const isSelf = user.id === currentUser.id
                    return (
                      <tr key={user.id} className="hover:bg-slate-900/50">
                        <td className="px-4 py-3 font-medium text-slate-100">
                          {user.name}
                          {isSelf && (
                            <span className="ml-2 text-[10px] text-slate-400">(tú)</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-300">
                          @{user.username}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ${
                              user.role === 'OWNER'
                                ? 'bg-amber-500/15 text-amber-300 ring-amber-500/30'
                                : 'bg-sky-500/15 text-sky-300 ring-sky-500/30'
                            }`}
                          >
                            {roleLabel(user.role)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ${
                              user.isActive
                                ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
                                : 'bg-rose-500/15 text-rose-300 ring-rose-500/30'
                            }`}
                          >
                            {user.isActive ? 'Activa' : 'Desactivada'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={isSelf || togglingUserId === user.id}
                            onClick={() => void handleToggleActive(user)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Power className="h-3 w-3" />
                            {user.isActive ? 'Desactivar' : 'Activar'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                  {users.length === 0 && !loadingUsers && (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                        Sin usuarios registrados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-400">
            Tu sesión tiene rol <strong className="text-sky-300">Empleada</strong>. La
            gestión de usuarios y configuraciones está restringida a la cuenta de Dueña.
          </section>
        )}

        <footer className="text-center text-[11px] text-slate-500">
          Sin pantallas de cobro/carrito, catálogo, importador, impresión térmica ni correos en esta fase.
        </footer>
      </div>
    </div>
  )
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800/70 bg-slate-950/60 px-3 py-2">
      <dt className="text-[11px] text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-mono text-xs text-slate-200">{value}</dd>
    </div>
  )
}
