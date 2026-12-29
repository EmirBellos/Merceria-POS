import { useState, type FormEvent } from 'react'
import { Delete, KeyRound, Layers, LogIn, XCircle } from 'lucide-react'
import type { PublicUser } from '@shared/schemas/auth.schema'

type InputMode = 'PIN' | 'PASSWORD'

interface LoginScreenProps {
  onLoginSuccess: (user: PublicUser) => void
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const

export function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  // Este selector solo cambia la ayuda visual (teclado numérico vs contraseña).
  // El rol real siempre se determina en el proceso Main a partir de SQLite.
  const [inputMode, setInputMode] = useState<InputMode>('PIN')
  const [username, setUsername] = useState('')
  const [credential, setCredential] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  function switchMode(nextMode: InputMode) {
    setInputMode(nextMode)
    setUsername('')
    setCredential('')
    setErrorMessage(null)
  }

  function appendDigit(digit: string) {
    setCredential((prev) => (prev.length >= 6 ? prev : `${prev}${digit}`))
  }

  function removeLastDigit() {
    setCredential((prev) => prev.slice(0, -1))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)
    setSubmitting(true)

    try {
      const response = await window.posApi.auth.login({
        username,
        credential
      })

      if (!response.ok) {
        setErrorMessage(response.error.message)
        return
      }

      onLoginSuccess(response.data)
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'No se pudo iniciar sesión.'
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
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                EMAROA POS
              </h1>
              <p className="text-xs text-slate-400">Inicia sesión para continuar</p>
            </div>
          </div>
        </header>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4 p-6">
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => switchMode('PIN')}
              className={`rounded-lg px-3 py-2 text-xs font-medium transition ${inputMode === 'PIN'
                  ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200'
                }`}
            >
              Empleada (PIN)
            </button>
            <button
              type="button"
              onClick={() => switchMode('PASSWORD')}
              className={`rounded-lg px-3 py-2 text-xs font-medium transition ${inputMode === 'PASSWORD'
                  ? 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30'
                  : 'text-slate-400 hover:text-slate-200'
                }`}
            >
              Dueña (Contraseña)
            </button>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-username" className="block text-xs font-medium text-slate-300">
              Usuario
            </label>
            <input
              id="login-username"
              type="text"
              required
              autoFocus
              value={username}
              onChange={(event) => setUsername(event.target.value.toLowerCase())}
              placeholder={inputMode === 'PIN' ? 'Ej. ana' : 'Ej. duena'}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          {inputMode === 'PIN' ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="login-pin" className="block text-xs font-medium text-slate-300">
                  PIN numérico (4 a 6 dígitos)
                </label>
                <input
                  id="login-pin"
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4,6}"
                  maxLength={6}
                  required
                  value={credential}
                  onChange={(event) => {
                    const digitsOnly = event.target.value.replace(/\D/g, '').slice(0, 6)
                    setCredential(digitsOnly)
                  }}
                  placeholder="••••"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-center font-mono text-lg tracking-[0.5em] text-slate-100 placeholder:tracking-normal placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {KEYPAD_DIGITS.map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => appendDigit(digit)}
                    className="rounded-lg border border-slate-800 bg-slate-950/90 py-2.5 font-mono text-base font-medium text-slate-100 transition hover:bg-slate-800 active:scale-95"
                  >
                    {digit}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCredential('')}
                  className="rounded-lg border border-slate-800 bg-slate-950/60 py-2.5 text-xs font-medium text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
                >
                  Limpiar
                </button>
                <button
                  type="button"
                  onClick={() => appendDigit('0')}
                  className="rounded-lg border border-slate-800 bg-slate-950/90 py-2.5 font-mono text-base font-medium text-slate-100 transition hover:bg-slate-800 active:scale-95"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={removeLastDigit}
                  aria-label="Borrar último dígito"
                  className="inline-flex items-center justify-center rounded-lg border border-slate-800 bg-slate-950/60 py-2.5 text-slate-300 transition hover:bg-slate-800"
                >
                  <Delete className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-xs font-medium text-slate-300">
                Contraseña
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={credential}
                  onChange={(event) => setCredential(event.target.value)}
                  placeholder="Ingresa tu contraseña"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-950/40 p-3 text-xs text-rose-200">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || username.trim().length < 3 || credential.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" />
            {submitting ? 'Verificando...' : 'Entrar'}
          </button>
        </form>
      </main>
    </div>
  )
}
