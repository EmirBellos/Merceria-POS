import { useState, type FormEvent } from 'react'
import { KeyRound, ShieldCheck, UserPlus, XCircle } from 'lucide-react'
import type { PublicUser } from '@shared/schemas/auth.schema'

interface OwnerSetupScreenProps {
  onOwnerCreated: (user: PublicUser) => void
}

export function OwnerSetupScreen({ onOwnerCreated }: OwnerSetupScreenProps) {
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)

    if (password !== confirmPassword) {
      setErrorMessage('Las contraseñas no coinciden.')
      return
    }

    setSubmitting(true)
    try {
      const response = await window.posApi.auth.setupOwner({
        name,
        username,
        password
      })

      if (!response.ok) {
        setErrorMessage(response.error.message)
        return
      }

      onOwnerCreated(response.data)
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'No se pudo completar la configuración inicial.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-full bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <main className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/85 shadow-2xl overflow-hidden">
        <header className="border-b border-slate-800 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                Configuración inicial
              </h1>
              <p className="text-xs text-slate-400">
                EMAROA POS · Crea la cuenta principal de la Dueña
              </p>
            </div>
          </div>
        </header>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4 p-6">
          <p className="text-xs leading-relaxed text-slate-400">
            No se encontraron cuentas de Dueña registradas. Esta cuenta tendrá acceso
            total para administrar empleadas y configuraciones locales.
          </p>

          <div className="space-y-1.5">
            <label htmlFor="setup-name" className="block text-xs font-medium text-slate-300">
              Nombre completo
            </label>
            <input
              id="setup-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ej. María González"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="setup-username" className="block text-xs font-medium text-slate-300">
              Usuario
            </label>
            <input
              id="setup-username"
              type="text"
              required
              value={username}
              onChange={(event) => setUsername(event.target.value.toLowerCase())}
              placeholder="Ej. duena"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
            <p className="text-[11px] text-slate-500">
              3 a 32 caracteres: minúsculas, números, punto o guiones.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="setup-password" className="block text-xs font-medium text-slate-300">
              Contraseña
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                id="setup-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="setup-confirm" className="block text-xs font-medium text-slate-300">
              Confirmar contraseña
            </label>
            <input
              id="setup-confirm"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Repite la contraseña"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          {errorMessage && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-950/40 p-3 text-xs text-rose-200">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            {submitting ? 'Creando cuenta...' : 'Crear cuenta de Dueña'}
          </button>
        </form>
      </main>
    </div>
  )
}
