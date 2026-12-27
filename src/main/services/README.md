# `src/main/services`

Servicios de infraestructura y dominio desacoplados de la capa IPC (Fase 2+).

Servicios planificados (no instalados ni implementados en Fase 1):

- **`printing/`**: Impresión térmica de tickets ESC/POS y apertura de cajón de dinero.
- **`mail/`**: Envío de cortes de caja y respaldos por correo electrónico (con cola offline para reintentos).
- **`import-export/`**: Importación y exportación de catálogo/reportes en formato Excel (`.xlsx`) y CSV.
- **`backup-scheduler.ts`**: Orquestación automática de respaldos usando `createDatabaseBackup` (`VACUUM INTO`).
