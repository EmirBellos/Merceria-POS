# Roadmap — EMAROA POS (Offline-First)

Plan de desarrollo incremental para el Sistema de Punto de Venta local de mercería (**Electron + electron-vite + React + TypeScript strict + Tailwind CSS + SQLite `better-sqlite3` + Zod + pnpm + electron-builder**).

> **Modalidad de trabajo:** Se ejecuta **una fase a la vez**, validando compilación, tipado y comportamiento antes de pasar a la siguiente tras confirmación explícita.

---

## Reglas generales para todas las fases

1. **Validación estricta:** Validar todos los payloads IPC y entradas externas (archivos CSV/XLSX, formularios, configuraciones) con **Zod** (`src/shared/schemas/`).
2. **Seguridad y RBAC en Main:** Proteger cada handler IPC en el proceso Main mediante `requireRole(allowedRoles)` (`src/main/services/auth.ts`). Nunca confiar en roles o validaciones provenientes del Renderer.
3. **Integridad transaccional y Kardex:** Toda operación de venta, cancelación y ajuste de inventario debe ejecutarse dentro de transacciones atómicas en SQLite (`db.transaction(...)`) y registrar su movimiento correspondiente en `inventory_movements`.
4. **Compatibilidad con mercería y escalas fijas:**
   - Precios e importes monetarios en `INTEGER` centavos (`MONEY_SCALE = 100`).
   - Cantidades y stock en `INTEGER` milésimas (`QUANTITY_SCALE = 1000`) para no romper compatibilidad futura con `unit_type = 'LENGTH' | 'WEIGHT'`.
   - Mantener compatibilidad y desacoplamiento con `stock_rules` (aún pendiente de reglas definitivas de la mercería).
5. **Empaquetado y gestor:** Usar **pnpm** con su configuración aislada por defecto (sin `node-linker=hoisted`) y mantener compatibilidad con **electron-builder**.

---

## Estado de fases

### Fase 1 — Base del proyecto, SQLite y diagnóstico inicial * Cubiertas *
- Estructura modular (`src/main/{db,ipc,services}`, `src/preload`, `src/shared`, `src/renderer`).
- Configuración strict de TypeScript, `electron-vite`, Tailwind CSS v4, `pnpm` y `electron-builder`.
- Conexión SQLite en `app.getPath('userData')` con modo `WAL`, `foreign_keys = ON`, utilidad `VACUUM INTO` y handler `db:healthcheck`.

### Fase 2 — Esquema SQLite completo, migraciones y autenticación por roles * Cubiertas *
- Runner de migraciones numeradas (`001_initial_schema.ts`, `schema_migrations`) con respaldo atómico previo vía `VACUUM INTO` si ya existen datos.
- Esquema completo (`users`, `categories`, `products`, `stock_rules`, `product_variants`, `cash_shifts`, `sales`, `sale_items`, `inventory_movements`, `alert_queue`, `promotions`, `promotion_rules`) e índices.
- Autenticación con `crypto.scrypt` + `crypto.timingSafeEqual`, sesión en memoria en Main, `requireRole(allowedRoles)` y pantallas iniciales (setup de Dueña, Login con teclado PIN, dashboard temporal y gestión de cuentas para `OWNER`).

---

### Fase 3 — Catálogo e Inventario (CRUD + Import/Export) 
- Gestión de `categories`, `products`, `product_variants` (SKU obligatorio + código de barras opcional) y base visual para asignar `stock_rules`.
- Importación y exportación masiva de inventario en `.csv` (`papaparse`) y `.xlsx` (`exceljs`) con validación por fila usando `zod`, vista previa de errores antes de insertar y descarga de plantilla base.
- Ajustes manuales de inventario (entradas/mermas) solo para `OWNER`, con registro en kardex (`inventory_movements`).

### Fase 4 — Pantalla de Punto de Venta (Cobro rápido)
- Interfaz optimizada para mostrador con lector de códigos de barras USB (HID) + búsqueda por SKU o nombre + atajos de teclado.
- Carrito de compras, cálculo de total y cambio, soporte para métodos de pago (`CASH`, `CARD`, `TRANSFER`, `MIXED`).
- Cierre de venta transaccional (`sales`, `sale_items` con snapshots de precio/nombre, descuento de stock y registro en kardex).
- Cancelación/reembolso de ventas (solo `OWNER`) revirtiendo inventario y registrando `CANCELLATION` en kardex.

### Fase 5 — Turnos y Corte de Caja (`cash_shifts`)
- Apertura de caja con fondo inicial, registro de entradas/retiros de efectivo y cierre/arqueo (esperado vs. contado, diferencia y notas).
- Reportes básicos de ventas diarias, productos más vendidos y utilidad estimada (restringido a `OWNER`).

### Fase 6 — Impresión Térmica (ESC/POS)
- Impresión directa silenciosa para tickets de 58mm/80mm (sin diálogos del navegador) vía cola `Generic / Text Only` de Windows (ej. `@point-of-sale/receipt-printer-encoder` o `node-thermal-printer`).
- Configurable desde ajustes (nombre de la mercería, ancho de papel, mensaje al pie y prueba de impresión).

### Fase 7 — Alertas de Stock por Correo y Reglas de Stock
- Completar columnas/condiciones definitivas de `stock_rules` cuando la mercería las entregue (nueva migración versionada con respaldo previo).
- Integrar `nodemailer` (SMTP desde el Main process) para procesar `alert_queue` en segundo plano o al hacer Corte de Caja, evitando correos duplicados (`low_stock_alerted_at`) y sin bloquear la caja si no hay internet.

### Fase 8 — Promociones de Temporada
- Motor `applyPromotions(cartItems, activePromotions)` conectado a `promotions` y `promotion_rules` (precios por docena/volumen, paquetes de distintos productos y precios especiales por fecha).

### Fase 9 — Respaldos Cifrados, Empaquetado `.exe` y Actualizaciones
- Script/rutina de respaldo automático con `VACUUM INTO` + cifrado local (`rclone crypt`) hacia nube gratuita y copia opcional en USB.
- Empaquetado final de producción con `electron-builder` en Windows `.exe`, pruebas de instalación limpia y configuración de `electron-updater` (GitHub Releases) con migraciones seguras al arrancar.
