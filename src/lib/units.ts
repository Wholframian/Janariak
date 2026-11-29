/** Escala una cantidad de receta a otras raciones. `null` significa "al gusto". */
export function scaleQuantity(
  quantity: number | null,
  baseServings: number,
  targetServings: number,
): number | null {
  if (quantity == null) return null
  if (baseServings <= 0) throw new Error('Las raciones base deben ser mayores que 0')
  return (quantity * targetServings) / baseServings
}

const FRACTIONS: [number, string][] = [
  [0.25, '¼'],
  [1 / 3, '⅓'],
  [0.5, '½'],
  [2 / 3, '⅔'],
  [0.75, '¾'],
]

/** Unidades que se cuentan enteras o en fracciones amables (½ cebolla, nunca 0,47). */
const COUNTABLE = new Set(['ud', 'diente', 'lata', 'paquete', 'manojo', 'rodaja', 'bote', 'botella', 'docena'])

/**
 * Formatea una cantidad para mostrarla en la interfaz.
 * - Unidades contables: enteros y fracciones comunes (1½, ¾).
 * - Peso y volumen: redondeo razonable (≈ 3 cifras significativas, sin decimales por encima de 100).
 */
export function formatQuantity(quantity: number | null, unit?: string | null): string {
  if (quantity == null) return ''
  if (quantity <= 0) return '0'
  if (unit && COUNTABLE.has(unit)) {
    const whole = Math.floor(quantity)
    const rest = quantity - whole
    let best: string | null = null
    let bestDiff = 0.125
    for (const [value, glyph] of FRACTIONS) {
      const diff = Math.abs(rest - value)
      if (diff < bestDiff) {
        bestDiff = diff
        best = glyph
      }
    }
    if (best) return whole > 0 ? `${whole}${best}` : best
    // Más cerca de un entero: redondea, pero nunca a 0
    const rounded = Math.round(quantity)
    return String(Math.max(rounded, 1))
  }
  const decimals = quantity >= 100 ? 0 : quantity >= 10 ? 1 : 2
  const factor = 10 ** decimals
  const rounded = Math.round(quantity * factor) / factor
  return rounded.toLocaleString('es-ES', { maximumFractionDigits: decimals })
}

export type UnitKind = 'mass' | 'volume' | 'count' | 'other'
export interface Unit {
  code: string
  kind: UnitKind
  to_base: number | null
}

/** Convierte entre unidades del mismo tipo (g ↔ kg, ml ↔ l). Devuelve `null` si no es posible. */
export function convertQuantity(quantity: number, from: Unit, to: Unit): number | null {
  if (from.code === to.code) return quantity
  if (from.kind !== to.kind || from.to_base == null || to.to_base == null) return null
  return (quantity * from.to_base) / to.to_base
}
