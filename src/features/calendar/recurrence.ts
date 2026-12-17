import { addDays, diffDays, isoWeekday, type Day } from '@/features/chores/recurrence'

export type EventRepeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly'

export interface EventTiming {
  start_date: Day
  end_date: Day | null
  repeat_kind: EventRepeat
  repeat_until: Day | null
  /** Para 'weekly': días ISO (1 = lunes … 7 = domingo); vacío = el día de la fecha de inicio. */
  weekdays?: number[]
}

/** ¿Empieza el evento (o una de sus repeticiones) ese día? Igual que event_dates() en la base de datos. */
export function startsOn(e: EventTiming, day: Day): boolean {
  if (day < e.start_date) return false
  if (e.repeat_until && day > e.repeat_until) return false
  switch (e.repeat_kind) {
    case 'none':
      return day === e.start_date
    case 'daily':
      return true
    case 'weekly':
      return e.weekdays?.length ? e.weekdays.includes(isoWeekday(day)) : isoWeekday(day) === isoWeekday(e.start_date)
    case 'monthly':
      return day.slice(8) === e.start_date.slice(8)
    case 'yearly':
      return day.slice(5) === e.start_date.slice(5)
  }
}

/** ¿Ocupa ese día? Los de varios días (sin repetir) se ven en todos sus días. */
export function occursOn(e: EventTiming, day: Day): boolean {
  if (e.repeat_kind === 'none' && e.end_date && e.end_date > e.start_date) return day >= e.start_date && day <= e.end_date
  return startsOn(e, day)
}

/** Días de la cuadrícula del mes (de lunes a domingo, 5 o 6 semanas). */
export function monthGrid(month: Day): Day[] {
  const first = `${month.slice(0, 7)}-01`
  const start = addDays(first, 1 - isoWeekday(first))
  const next = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)
  const lastDay = addDays(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`, -1)
  const weeks = Math.ceil((diffDays(start, lastDay) + 1) / 7)
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i))
}

export const REPEAT_LABEL: Record<EventRepeat, string> = {
  none: 'No se repite',
  daily: 'Cada día',
  weekly: 'Cada semana',
  monthly: 'Cada mes',
  yearly: 'Cada año',
}

/** Un trozo de evento dentro de una semana: del día `from` al `to` (0 = lunes … 6 = domingo), en el carril `lane`. */
export interface WeekSegment<T> {
  item: T
  from: number
  to: number
  lane: number
  /** El evento sigue desde la semana anterior / continúa en la siguiente. */
  cutStart: boolean
  cutEnd: boolean
}

const isSpan = (e: EventTiming) => e.repeat_kind === 'none' && !!e.end_date && e.end_date > e.start_date

/**
 * Coloca los eventos de una semana en carriles, como en la vista de mes de un calendario:
 * los de varios días son una sola barra; primero los más largos, luego los de todo el día y luego por hora.
 */
export function layoutWeek<T extends EventTiming & { start_time: string | null; title: string }>(items: T[], days: Day[]): WeekSegment<T>[] {
  const first = days[0]
  const last = days[days.length - 1]
  const segs: Omit<WeekSegment<T>, 'lane'>[] = []
  for (const item of items) {
    if (isSpan(item)) {
      if (item.start_date > last || item.end_date! < first) continue
      const a = item.start_date < first ? first : item.start_date
      const b = item.end_date! > last ? last : item.end_date!
      segs.push({ item, from: diffDays(first, a), to: diffDays(first, b), cutStart: item.start_date < first, cutEnd: item.end_date! > last })
    } else {
      days.forEach((d, i) => startsOn(item, d) && segs.push({ item, from: i, to: i, cutStart: false, cutEnd: false }))
    }
  }
  segs.sort(
    (x, y) =>
      y.to - y.from - (x.to - x.from) ||
      x.from - y.from ||
      Number(x.item.start_time !== null) - Number(y.item.start_time !== null) ||
      (x.item.start_time ?? '').localeCompare(y.item.start_time ?? '') ||
      x.item.title.localeCompare(y.item.title),
  )
  const lanes: boolean[][] = []
  return segs.map((s) => {
    let lane = lanes.findIndex((busy) => !busy.slice(s.from, s.to + 1).some(Boolean))
    if (lane < 0) lane = lanes.push(Array(days.length).fill(false)) - 1
    for (let i = s.from; i <= s.to; i++) lanes[lane][i] = true
    return { ...s, lane }
  })
}

/**
 * Con sitio para `capacity` carriles por día: qué trozos se ven y cuántos quedan ocultos cada día (el «+N»).
 * Si un día no cabe todo, su último carril se reserva para el «+N».
 */
export function fitWeek<T>(segs: WeekSegment<T>[], days: number, capacity: number) {
  const perDay = Array.from({ length: days }, (_, i) => segs.filter((s) => s.from <= i && i <= s.to).length)
  const room = perDay.map((n) => (n > capacity ? Math.max(capacity - 1, 0) : capacity))
  const shown = segs.filter((s) => s.lane < Math.min(...room.slice(s.from, s.to + 1)))
  const hidden = perDay.map((n, i) => n - shown.filter((s) => s.from <= i && i <= s.to).length)
  return { shown, hidden, room }
}

/** Número de semana del año (ISO 8601: empieza en lunes; la semana 1 es la del primer jueves). */
export function isoWeek(day: Day): number {
  const thursday = addDays(day, 4 - isoWeekday(day))
  return Math.floor(diffDays(`${thursday.slice(0, 4)}-01-01`, thursday) / 7) + 1
}
