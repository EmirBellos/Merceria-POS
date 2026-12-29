/**
 * Escalas numéricas fijas usadas en SQLite para evitar errores IEEE-754.
 */
export const MONEY_SCALE = 100 // 1 peso = 100 centavos
export const QUANTITY_SCALE = 1000 // 1 unidad/metro/kg = 1000 milésimas
