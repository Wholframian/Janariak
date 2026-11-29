/**
 * Interpreta lo que se escribe en el buscador: "2 kg patatas", "leche 1l", "3 huevos".
 * Devuelve el texto a buscar y, si la hay, la cantidad y la unidad.
 */
export interface ParsedItem {
  query: string
  quantity: number | null
  unit: string | null
}

const UNIT_ALIASES: Record<string, string> = {
  g: 'g', gr: 'g', gramos: 'g', grs: 'g',
  kg: 'kg', kilo: 'kg', kilos: 'kg',
  ml: 'ml', cl: 'cl',
  l: 'l', litro: 'l', litros: 'l',
  ud: 'ud', uds: 'ud', unidad: 'ud', unidades: 'ud', u: 'ud',
  docena: 'docena', docenas: 'docena',
  lata: 'lata', latas: 'lata',
  paquete: 'paquete', paquetes: 'paquete', paq: 'paquete',
  bote: 'bote', botes: 'bote',
  botella: 'botella', botellas: 'botella',
}

const NUMBER = String.raw`(\d+(?:[.,]\d+)?)`
const LEADING = new RegExp(String.raw`^${NUMBER}\s*([a-záéíóúñ]+)?\s+(.+)$`, 'i')
const TRAILING = new RegExp(String.raw`^(.+?)\s+${NUMBER}\s*([a-záéíóúñ]+)?$`, 'i')

const toNumber = (s: string) => Number(s.replace(',', '.'))

export function parseItem(input: string): ParsedItem {
  const text = input.trim().replace(/\s+/g, ' ')
  const lead = LEADING.exec(text)
  if (lead) {
    const [, n, maybeUnit, rest] = lead
    const unit = maybeUnit ? UNIT_ALIASES[maybeUnit.toLowerCase()] : undefined
    if (unit) return { query: rest, quantity: toNumber(n), unit }
    // "3 huevos": el número va sin unidad y la palabra es parte del nombre
    return { query: maybeUnit ? `${maybeUnit} ${rest}` : rest, quantity: toNumber(n), unit: null }
  }
  const trail = TRAILING.exec(text)
  if (trail) {
    const [, rest, n, maybeUnit] = trail
    const unit = maybeUnit ? UNIT_ALIASES[maybeUnit.toLowerCase()] : undefined
    if (!maybeUnit || unit) return { query: rest, quantity: toNumber(n), unit: unit ?? null }
  }
  return { query: text, quantity: null, unit: null }
}
