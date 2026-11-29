/**
 * Buscador instantáneo del catálogo, en el propio dispositivo.
 * Ignora tildes, mayúsculas y plurales, busca también por alias (marcas,
 * nombres alternativos) y tolera una letra mal escrita.
 */
export interface Searchable {
  id: string
  name: string
  category_id: number
  aliases?: string[]
}

interface Entry<T> {
  item: T
  texts: { norm: string; tokens: string[]; alias: boolean }[]
}

export interface SearchIndex<T> {
  entries: Entry<T>[]
}

export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim()
}

/** Quita el plural: "tomates" → "tomate", "limones" → "limon", "pilas" → "pila". */
export function stem(w: string): string {
  if (w.length > 3 && w.endsWith('es') && /[lnrdzj]es$/.test(w)) return w.slice(0, -2)
  if (w.length > 3 && w.endsWith('s')) return w.slice(0, -1)
  return w
}

const STOP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'con', 'en', 'para', 'al', 'a'])

function tokens(norm: string): string[] {
  return norm.split(' ').filter((t) => t && !STOP.has(t)).map(stem)
}

export function buildIndex<T extends Searchable>(items: T[]): SearchIndex<T> {
  return {
    entries: items.map((item) => ({
      item,
      texts: [
        { norm: normalize(item.name), alias: false },
        ...(item.aliases ?? []).map((a) => ({ norm: normalize(a), alias: true })),
      ].map((t) => ({ ...t, tokens: tokens(t.norm) })),
    })),
  }
}

/** ¿Están a una letra de distancia (cambio, falta o sobra)? */
function nearlyEqual(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  let j = 0
  let edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++
      j++
      continue
    }
    if (++edits > 1) return false
    if (a.length > b.length) i++
    else if (b.length > a.length) j++
    else {
      i++
      j++
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}

function scoreText(q: string, qTokens: string[], t: { norm: string; tokens: string[] }): number {
  if (!t.norm) return 0
  const joined = t.tokens.join(' ')
  if (t.norm === q || joined === qTokens.join(' ')) return 100
  if (t.norm.startsWith(q)) return 90
  if (qTokens.length === 0) return 0
  const prefixAll = qTokens.every((qt) => t.tokens.some((tt) => tt.startsWith(qt)))
  if (prefixAll) return t.tokens[0]?.startsWith(qTokens[0]) ? 80 : 70
  if (q.length >= 3 && t.norm.includes(q)) return 50
  const fuzzyAll = qTokens.every(
    (qt) =>
      t.tokens.some((tt) => tt.startsWith(qt)) ||
      (qt.length >= 4 && t.tokens.some((tt) => nearlyEqual(qt, tt) || nearlyEqual(qt, tt.slice(0, qt.length)))),
  )
  return fuzzyAll ? 30 : 0
}

export function searchIndex<T extends Searchable>(
  index: SearchIndex<T>,
  query: string,
  opts: { limit?: number; categoryId?: number | null } = {},
): T[] {
  const q = normalize(query)
  const limit = opts.limit ?? 30
  const inCat = (e: Entry<T>) => opts.categoryId == null || e.item.category_id === opts.categoryId
  if (!q) return []
  const qTokens = tokens(q)
  const scored: { item: T; s: number }[] = []
  for (const e of index.entries) {
    if (!inCat(e)) continue
    let best = 0
    for (const t of e.texts) {
      const s = scoreText(q, qTokens, t) - (t.alias ? 5 : 0)
      if (s > best) best = s
    }
    if (best > 0) scored.push({ item: e.item, s: best - Math.min(e.item.name.length / 10, 9) })
  }
  scored.sort((a, b) => b.s - a.s || a.item.name.localeCompare(b.item.name, 'es'))
  return scored.slice(0, limit).map((x) => x.item)
}
