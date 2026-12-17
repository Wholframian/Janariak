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
