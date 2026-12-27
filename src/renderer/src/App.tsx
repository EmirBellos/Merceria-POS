import { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle2,
  Database,
  FolderOpen,
  Layers,
  Palette,
  RefreshCw,
  ShieldCheck,
  XCircle
} from 'lucide-react'
import {
  DbHealthcheckResultSchema,
  type DbHealthcheckResult
} from '@shared/schemas/db.schema'

type LoadState =
  | { phase: 'loading' }
  | { phase: 'ready'; result: DbHealthcheckResult }
  | { phase: 'failed'; message: string }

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

export default function App() {
  const [state, setState] = useState<LoadState>({ phase: 'loading' })

  const runHealthcheck = useCallback(async () => {
    setState({ phase: 'loading' })
    try {
      const raw = await window.posApi.db.healthcheck()
      const parsed = DbHealthcheckResultSchema.parse(raw)
      setState({ phase: 'ready', result: parsed })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error inesperado al ejecutar db:healthcheck'
      setState({ phase: 'failed', message })
    }
  }, [])

  useEffect(() => {
    void runHealthcheck()
  }, [runHealthcheck])

  const isDbConnected = state.phase === 'ready' && state.result.ok

  return (
    <div className="min-h-full bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <main className="w-full max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/80 shadow-2xl overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                EMAROA POS
              </h1>
              <p className="text-xs text-slate-400">
                Fase 1 · Diagnóstico base offline-first (SQLite + IPC + Tailwind)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void runHealthcheck()}
            disabled={state.phase === 'loading'}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${state.phase === 'loading' ? 'animate-spin' : ''}`}
            />
            Refrescar
          </button>
        </header>

        <section className="space-y-6 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatusCard
              icon={<ShieldCheck className="h-5 w-5 text-emerald-400" />}
              title="Electron + IPC"
              badge="Activo"
              badgeVariant="ok"
              description="Puente tipado con contextIsolation y sandbox activos."
            />
            <StatusCard
              icon={<Palette className="h-5 w-5 text-sky-400" />}
              title="React + Tailwind"
              badge="Conectado"
              badgeVariant="ok"
              description="Estilos utilitarios y lucide-react renderizando."
            />
            <StatusCard
              icon={
                <Database
                  className={`h-5 w-5 ${isDbConnected
                    ? 'text-emerald-400'
                    : state.phase === 'loading'
                      ? 'text-amber-400'
                      : 'text-rose-400'
                    }`}
                />
              }
              title="SQLite local"
              badge={
                state.phase === 'loading'
                  ? 'Verificando...'
                  : isDbConnected
                    ? 'Conectado'
                    : 'Error'
              }
              badgeVariant={
                state.phase === 'loading'
                  ? 'pending'
                  : isDbConnected
                    ? 'ok'
                    : 'error'
              }
              description={
                state.phase === 'ready'
                  ? `app_meta · esquema v${state.result.schemaVersion}`
                  : 'Esperando respuesta de db:healthcheck'
              }
            />
          </div>

          {state.phase === 'ready' && state.result.ok && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-5">
              <div className="mb-4 flex items-center gap-2 text-sm font-medium text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <span>Base de datos verificada mediante IPC (db:healthcheck)</span>
              </div>

              <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                <DetailItem label="Aplicación" value={`${state.result.appName} v${state.result.appVersion}`} />
                <DetailItem label="Versión de esquema (app_meta)" value={`v${state.result.schemaVersion}`} />
                <DetailItem label="Motor SQLite" value={`SQLite ${state.result.engineVersion}`} />
                <DetailItem label="Modo journal" value={state.result.journalMode.toUpperCase()} />
                <DetailItem label="Tamaño del archivo" value={formatBytes(state.result.dbSizeBytes)} />
                <DetailItem
                  label="Entorno"
                  value={`Electron ${state.result.electronVersion} · Node ${state.result.nodeVersion}`}
                />
              </dl>

              <div className="mt-4 flex items-start gap-2 rounded-lg border border-slate-800/80 bg-slate-900/60 p-3">
                <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Ubicación de la BD (app.getPath(&apos;userData&apos;))
                  </p>
                  <p className="mt-0.5 break-all font-mono text-xs text-slate-200">
                    {state.result.dbPath}
                  </p>
                </div>
              </div>
            </div>
          )}

          {state.phase === 'ready' && !state.result.ok && (
            <ErrorBanner message={state.result.errorMessage ?? 'No se pudo conectar a SQLite.'} />
          )}

          {state.phase === 'failed' && <ErrorBanner message={state.message} />}

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-4 text-[11px] text-slate-500">
            <span>Sin pantallas de venta, inventario, correo ni autenticación en esta fase.</span>
            {state.phase === 'ready' && (
              <span className="font-mono">
                Última verificación: {new Date(state.result.checkedAt).toLocaleTimeString()}
              </span>
            )}
          </footer>
        </section>
      </main>
    </div>
  )
}

interface StatusCardProps {
  icon: React.ReactNode
  title: string
  badge: string
  badgeVariant: 'ok' | 'pending' | 'error'
  description: string
}

function StatusCard({
  icon,
  title,
  badge,
  badgeVariant,
  description
}: StatusCardProps) {
  const badgeClasses =
    badgeVariant === 'ok'
      ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
      : badgeVariant === 'pending'
        ? 'bg-amber-500/15 text-amber-300 ring-amber-500/30'
        : 'bg-rose-500/15 text-rose-300 ring-rose-500/30'

  return (
    <article className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
      <div className="flex items-center justify-between gap-2">
        {icon}
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ${badgeClasses}`}>
          {badge}
        </span>
      </div>
      <h2 className="mt-3 text-sm font-medium text-white">{title}</h2>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">{description}</p>
    </article>
  )
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800/70 bg-slate-900/50 px-3 py-2">
      <dt className="text-[11px] text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-mono text-xs text-slate-200">{value}</dd>
    </div>
  )
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-950/40 p-4 text-sm text-rose-200">
      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
      <div>
        <p className="font-medium text-rose-300">Error de verificación</p>
        <p className="mt-1 font-mono text-xs text-rose-200/90">{message}</p>
      </div>
    </div>
  )
}
