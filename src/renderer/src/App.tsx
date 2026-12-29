import { useCallback, useEffect, useState } from 'react'
import { Loader2, XCircle } from 'lucide-react'
import type { PublicUser } from '@shared/schemas/auth.schema'
import { DashboardScreen } from './components/DashboardScreen'
import { LoginScreen } from './components/LoginScreen'
import { OwnerSetupScreen } from './components/OwnerSetupScreen'

type AppView =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'setup' }
  | { kind: 'login' }
  | { kind: 'dashboard'; user: PublicUser }

export default function App() {
  const [view, setView] = useState<AppView>({ kind: 'loading' })

  const syncAuthStatus = useCallback(async () => {
    setView({ kind: 'loading' })
    try {
      const response = await window.posApi.auth.status()
      if (!response.ok) {
        setView({ kind: 'error', message: response.error.message })
        return
      }

      if (response.data.needsSetup) {
        setView({ kind: 'setup' })
        return
      }

      if (response.data.user) {
        setView({ kind: 'dashboard', user: response.data.user })
        return
      }

      setView({ kind: 'login' })
    } catch (error) {
      setView({
        kind: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'No se pudo verificar el estado de autenticación.'
      })
    }
  }, [])

  useEffect(() => {
    void syncAuthStatus()
  }, [syncAuthStatus])

  if (view.kind === 'loading') {
    return (
      <div className="min-h-full bg-slate-950 text-slate-300 flex items-center justify-center gap-2 text-sm">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
        <span>Iniciando EMAROA POS...</span>
      </div>
    )
  }

  if (view.kind === 'error') {
    return (
      <div className="min-h-full bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-rose-500/30 bg-rose-950/35 p-6 space-y-4">
          <div className="flex items-start gap-3">
            <XCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
            <div>
              <h1 className="text-sm font-semibold text-rose-200">
                Error al iniciar la sesión
              </h1>
              <p className="mt-1 text-xs text-rose-200/80">{view.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void syncAuthStatus()}
            className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700"
          >
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  if (view.kind === 'setup') {
    return (
      <OwnerSetupScreen
        onOwnerCreated={(user) => setView({ kind: 'dashboard', user })}
      />
    )
  }

  if (view.kind === 'login') {
    return (
      <LoginScreen
        onLoginSuccess={(user) => setView({ kind: 'dashboard', user })}
      />
    )
  }

  return (
    <DashboardScreen
      currentUser={view.user}
      onLogout={() => void syncAuthStatus()}
    />
  )
}
