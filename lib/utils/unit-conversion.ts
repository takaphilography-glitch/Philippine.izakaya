// ============================================================
// Unit Conversion Utilities
//
// Static table mirrors unit_conversions DB table.
// Used in both server-side logic and client-side previews
// without requiring a DB round-trip.
// ============================================================

// factor: multiply fromUnit quantity by factor to get toUnit quantity
const CONVERSIONS: Record<string, Record<string, number>> = {
  // Weight
  g:  { kg: 0.001, mg: 1000,      g: 1 },
  kg: { g: 1000,   mg: 1_000_000, kg: 1 },
  mg: { g: 0.001,  kg: 0.000_001, mg: 1 },
  // Volume
  mL: { L: 0.001,  ml: 1, cc: 1,  mL: 1 },
  ml: { L: 0.001,  mL: 1, cc: 1,  ml: 1 },
  L:  { mL: 1000,  ml: 1000, cc: 1000, L: 1 },
  cc: { mL: 1,     ml: 1,   L: 0.001, cc: 1 },
  // Count — same-unit only
  本: { 本: 1 },
  個: { 個: 1 },
  袋: { 袋: 1 },
  箱: { 箱: 1 },
  枚: { 枚: 1 },
  缶: { 缶: 1 },
  瓶: { 瓶: 1 },
}

/** Returns conversion factor, or null if no known conversion exists */
export function getConversionFactor(fromUnit: string, toUnit: string): number | null {
  if (fromUnit === toUnit) return 1
  return CONVERSIONS[fromUnit]?.[toUnit] ?? null
}

/**
 * Convert quantity from one unit to another.
 * Returns null if conversion is not defined.
 */
export function convertUnit(
  quantity: number,
  fromUnit: string,
  toUnit: string
): number | null {
  const factor = getConversionFactor(fromUnit, toUnit)
  if (factor === null) return null
  return Math.round(quantity * factor * 1_000_000) / 1_000_000
}

/**
 * Normalise a unit string for comparison
 * e.g. "KG" → "kg", "Ml" → "mL", "ｋｇ" → "kg"
 */
export function normalizeUnit(unit: string): string {
  const s = unit.trim()
  // Full-width → half-width
  const hw = s.replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0xFEE0)
  )
  const lower = hw.toLowerCase()
  // Aliases
  const ALIASES: Record<string, string> = {
    kilogram: 'kg', kilograms: 'kg',
    gram: 'g', grams: 'g',
    milligram: 'mg',
    liter: 'L', litre: 'L', liters: 'L', litres: 'L',
    milliliter: 'mL', millilitre: 'mL',
    'ml': 'mL',
    piece: '個', pieces: '個', pcs: '個',
    bottle: '本', bottles: '本',
    bag: '袋', bags: '袋',
    box: '箱', boxes: '箱',
  }
  return ALIASES[lower] ?? hw
}

/** Are two units in the same dimension (can be converted)? */
export function isSameDimension(a: string, b: string): boolean {
  if (a === b) return true
  return getConversionFactor(normalizeUnit(a), normalizeUnit(b)) !== null
}
