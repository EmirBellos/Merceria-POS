import type Database from 'better-sqlite3'

export interface Migration {
  readonly version: number
  readonly name: string
  readonly up: (db: Database.Database) => void
}

/**
 * Migración 001 — Esquema inicial completo de EMAROA POS.
 *
 * Convenciones estrictas de representación numérica:
 * - Valores monetarios (`cost_price`, `sale_price`, `subtotal`, `discount_total`,
 *   `total`, `amount_paid`, `change_given`, `unit_price`, `discount_applied`,
 *   `line_total`, `opening_amount`, `expected_cash`, `actual_cash`, `difference`,
 *   `special_price`): `INTEGER` en **centavos** (ej. $12.50 = 1250).
 * - Cantidades y stock (`stock`, `quantity`, `quantity_delta`, `stock_after`,
 *   `min_quantity`): `INTEGER` en **milésimas** (escala fija x1000, ej. 1 unidad = 1000,
 *   1.25 m = 1250). Permite operar por unidad entera hoy y soportar decimales/metros
 *   sin migrar el esquema ni sufrir errores IEEE-754.
 * - Banderas booleanas (`is_active`): `INTEGER` 0/1 con CHECK.
 * - Fechas/horas: texto ISO-8601 UTC generado con strftime().
 */
export const initialSchemaMigration: Migration = {
  version: 2,
  name: '001_initial_schema',
  up: (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        credential_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('OWNER', 'EMPLOYEE')),
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      ) STRICT;

      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        sku_prefix TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
      ) STRICT;

      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER NOT NULL REFERENCES categories(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        name TEXT NOT NULL,
        brand TEXT NOT NULL DEFAULT '',
        unit_type TEXT NOT NULL CHECK (unit_type IN ('UNIT', 'LENGTH', 'WEIGHT')),
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      ) STRICT;

      -- Tabla base preparada para agregar después las columnas y condiciones exactas
      -- de stock bajo / alertas que defina la mercería.
      CREATE TABLE IF NOT EXISTS stock_rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        description TEXT,
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      ) STRICT;

      CREATE TABLE IF NOT EXISTS product_variants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL REFERENCES products(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        stock_rule_id INTEGER REFERENCES stock_rules(id) ON UPDATE CASCADE ON DELETE SET NULL,
        variant_name TEXT NOT NULL,
        sku TEXT NOT NULL UNIQUE,
        barcode TEXT UNIQUE,
        cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
        sale_price INTEGER NOT NULL DEFAULT 0 CHECK (sale_price >= 0),
        stock INTEGER NOT NULL DEFAULT 0,
        low_stock_alerted_at TEXT,
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      ) STRICT;

      CREATE TABLE IF NOT EXISTS cash_shifts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        opened_by_user_id INTEGER NOT NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        closed_by_user_id INTEGER REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        opening_amount INTEGER NOT NULL CHECK (opening_amount >= 0),
        expected_cash INTEGER,
        actual_cash INTEGER,
        difference INTEGER,
        status TEXT NOT NULL CHECK (status IN ('OPEN', 'CLOSED')),
        notes TEXT,
        opened_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        closed_at TEXT
      ) STRICT;

      CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_number TEXT NOT NULL UNIQUE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        cash_shift_id INTEGER REFERENCES cash_shifts(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
        discount_total INTEGER NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
        total INTEGER NOT NULL CHECK (total >= 0),
        payment_method TEXT NOT NULL CHECK (payment_method IN ('CASH', 'CARD', 'TRANSFER', 'MIXED')),
        amount_paid INTEGER NOT NULL CHECK (amount_paid >= 0),
        change_given INTEGER NOT NULL DEFAULT 0 CHECK (change_given >= 0),
        status TEXT NOT NULL CHECK (status IN ('COMPLETED', 'CANCELLED')),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      ) STRICT;

      CREATE TABLE IF NOT EXISTS sale_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL REFERENCES sales(id) ON UPDATE CASCADE ON DELETE CASCADE,
        variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        product_name_snapshot TEXT NOT NULL,
        sku_snapshot TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
        discount_applied INTEGER NOT NULL DEFAULT 0 CHECK (discount_applied >= 0),
        line_total INTEGER NOT NULL CHECK (line_total >= 0)
      ) STRICT;

      CREATE TABLE IF NOT EXISTS inventory_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        type TEXT NOT NULL CHECK (type IN ('SALE', 'PURCHASE', 'ADJUSTMENT', 'RETURN', 'CANCELLATION')),
        quantity_delta INTEGER NOT NULL,
        stock_after INTEGER NOT NULL,
        reason TEXT,
        reference_sale_id INTEGER REFERENCES sales(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      ) STRICT;

      CREATE TABLE IF NOT EXISTS alert_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON UPDATE CASCADE ON DELETE CASCADE,
        type TEXT NOT NULL CHECK (type IN ('LOW_STOCK')),
        payload_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'FAILED')),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        sent_at TEXT
      ) STRICT;

      CREATE TABLE IF NOT EXISTS promotions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('TIERED_QTY', 'BUNDLE', 'FIXED_PRICE')),
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      ) STRICT;

      CREATE TABLE IF NOT EXISTS promotion_rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        promotion_id INTEGER NOT NULL REFERENCES promotions(id) ON UPDATE CASCADE ON DELETE CASCADE,
        variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON UPDATE CASCADE ON DELETE CASCADE,
        min_quantity INTEGER NOT NULL CHECK (min_quantity > 0),
        special_price INTEGER NOT NULL CHECK (special_price >= 0)
      ) STRICT;

      -- Índices de búsqueda frecuente
      CREATE INDEX IF NOT EXISTS idx_product_variants_sku
        ON product_variants(sku);
      CREATE INDEX IF NOT EXISTS idx_product_variants_barcode
        ON product_variants(barcode);
      CREATE INDEX IF NOT EXISTS idx_product_variants_stock_rule_id
        ON product_variants(stock_rule_id);
      CREATE INDEX IF NOT EXISTS idx_products_name
        ON products(name);
      CREATE INDEX IF NOT EXISTS idx_sales_created_at
        ON sales(created_at);
      CREATE INDEX IF NOT EXISTS idx_inventory_movements_variant_id
        ON inventory_movements(variant_id);

      -- Índices auxiliares para llaves foráneas en consultas de detalle
      CREATE INDEX IF NOT EXISTS idx_products_category_id
        ON products(category_id);
      CREATE INDEX IF NOT EXISTS idx_product_variants_product_id
        ON product_variants(product_id);
      CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id
        ON sale_items(sale_id);
      CREATE INDEX IF NOT EXISTS idx_promotion_rules_promotion_id
        ON promotion_rules(promotion_id);
      CREATE INDEX IF NOT EXISTS idx_alert_queue_status
        ON alert_queue(status);
    `)
  }
}
