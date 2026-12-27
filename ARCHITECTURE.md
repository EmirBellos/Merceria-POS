# Arquitectura — EMAROA POS (Offline-First)

Sistema de Punto de Venta local para mercería construido con **Electron**, **electron-vite**, **React**, **Tailwind CSS**, **TypeScript (strict)** y **SQLite (`better-sqlite3`)**, gestionado con **pnpm** (configuración por defecto, sin `node-linker=hoisted`) y empaquetado con **electron-builder**.

## Estructura de carpetas

```text
src/
├── main/
│   ├── index.ts          # Ciclo de vida de Electron, single-instance lock, BrowserWindow segura y CSP en prod
│   ├── db/               # Capa de persistencia local (SQLite en app.getPath('userData'))
│   │   ├── connection.ts # Singleton, PRAGMAs (WAL, NORMAL, foreign_keys, busy_timeout) y cierre limpio
│   │   ├── migrations.ts # Migraciones transaccionales versionadas (tabla app_meta + PRAGMA user_version)
│   │   ├── backup.ts     # Utilidad de respaldo consistente en caliente usando VACUUM INTO
│   │   ├── health.ts     # Diagnóstico de salud (db:healthcheck) validado con Zod
│   │   └── index.ts
│   ├── ipc/              # Handlers IPC agrupados por dominio
│   │   ├── db.ipc.ts     # Canal db:healthcheck
│   │   └── index.ts
│   └── services/         # Futuros servicios (correo, impresión ESC/POS, import/export Excel)
├── preload/
│   ├── index.ts          # Puente tipado expuesto vía contextBridge (window.posApi)
│   └── index.d.ts        # Declaraciones globales para TypeScript en el Renderer
├── shared/
│   ├── ipc-channels.ts   # Constantes centralizadas de canales IPC
│   ├── schemas/          # Esquemas Zod y tipos inferidos compartidos
│   └── index.ts
└── renderer/
    ├── index.html
    └── src/
        ├── main.tsx
        ├── index.css     # Entrada de Tailwind CSS v4 (@import "tailwindcss")
        └── App.tsx       # Pantalla de diagnóstico inicial (Fase 1)
```

## Decisiones clave

1. **Seguridad IPC**:
   - `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`.
   - El Renderer no tiene acceso directo a Node ni a `ipcRenderer`; solo consume métodos explícitos y tipados desde `window.posApi`.
   - Los contratos de datos entre procesos se validan con **Zod** (`src/shared/schemas`).
   - Navegación externa y ventanas emergentes bloqueadas en `main/index.ts`.
   - `Content-Security-Policy` estricta aplicada en producción (`app.isPackaged`).

2. **Persistencia offline-first y preparación para mercería**:
   - La base SQLite reside en `<userData>/data/emaroa-pos.db` (nunca en la carpeta de instalación).
   - `electron-builder.yml` incluye `deleteAppDataOnUninstall: false` para proteger los datos del negocio ante actualizaciones o reinstalaciones.
   - Modo `WAL` + `synchronous = NORMAL` + `foreign_keys = ON` + `busy_timeout = 5000`.
   - Respaldos en caliente mediante `VACUUM INTO` hacia `<userData>/backups/`.
   - **Convención para fases siguientes (venta por unidad hoy, decimales/metros mañana)**:
     - Cantidades almacenadas como enteros escalados (`INTEGER`, ej. `quantity_milli` donde `1000` = `1.000` m o unidad) para evitar imprecisiones de punto flotante.
     - Importes/precios almacenados como enteros en unidad mínima (centavos `INTEGER`).
     - Tablas preparadas para promociones desacopladas (`promotions`, `promotion_rules`, `sale_item_adjustments`) sin acoplarlas al catálogo base.

3. **Empaquetado con pnpm + `electron-builder`**:
   - Se mantiene el layout aislado por defecto de pnpm (sin `.npmrc` con `node-linker=hoisted`).
   - En `pnpm v11`, las aprobaciones de scripts de compilación nativa viven en `pnpm-workspace.yaml` (`allowBuilds`).
   - `better-sqlite3` v13+ incluye binarios precompilados universales con **Node-API (N-API)** en `prebuilds/` (por ejemplo `win32-x64.node`), por lo que no requiere `node-gyp` ni Visual Studio Build Tools en Windows; por ello se configura `better-sqlite3: false` en `allowBuilds` y `npmRebuild: false` en `electron-builder.yml`.
   - `better-sqlite3` se mantiene externo en `electron-vite` (`externalizeDepsPlugin()`) y se desempaqueta del ASAR (`asarUnpack: ['**/*.node', 'node_modules/better-sqlite3/**/*']`).

## Librerías planificadas para fases posteriores (no instaladas aún)

| Dominio | Ubicación prevista | Librerías candidatas | Propósito |
| --- | --- | --- | --- |
| Impresión térmica ESC/POS | `src/main/services/printing/` | `escpos` / `escpos-usb` o generación directa de buffers ESC/POS sobre spooler de Windows | Impresión de tickets de venta, cortes y apertura de cajón |
| Correo electrónico | `src/main/services/mail/` | `nodemailer` | Envío de cortes de caja y respaldos automáticos con cola offline |
| Importación / exportación | `src/main/services/import-export/` | `exceljs` (o `xlsx` evaluando mantenimiento/seguridad) | Carga masiva de catálogo/precios y exportación de reportes a `.xlsx` |
| Autenticación local | `src/main/ipc/auth.ipc.ts` | `node:crypto` (`scrypt`) — sin dependencia externa | PIN/contraseña para cajeros y administradores con roles |
| Gestión de estado UI (si crece) | `src/renderer/src/store/` | `zustand` | Estado del carrito, turno activo y preferencias de UI |
