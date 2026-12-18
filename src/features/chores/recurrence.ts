/** Fechas como 'YYYY-MM-DD' en hora local (lo que ve la familia en su móvil). */
export type Day = string

export interface Repeat {
  repeat_kind: 'once' | 'daily' | 'weekly' | 'every_n'
  weekdays: number[]
  every_n_days: number | null
  start_date: Day
}

export function toDay(d: Date): Day {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function fromDay(day: Day): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(day: Day, n: number): Day {
  const d = fromDay(day)
  d.setDate(d.getDate() + n)
  return toDay(d)
}

/** Días entre dos fechas (b - a), sin líos con el cambio de hora. */
export function diffDays(a: Day, b: Day): number {
  // Date.UTC cuenta los meses desde 0: con el mes tal cual (1-12) las fechas de meses
  // distintos salían corridas (p. ej. del 29 de marzo al 4 de abril daba 5 días en vez de 6)
  const utc = (d: Day) => {
    const [y, m, dd] = d.split('-').map(Number)
    return Date.UTC(y, m - 1, dd)
  }
  const ua = utc(a)
  const ub = utc(b)
  return Math.round((ub - ua) / 86_400_000)
}

/** Día de la semana ISO: 1 = lunes … 7 = domingo. */
export const isoWeekday = (day: Day) => ((fromDay(day).getDay() + 6) % 7) + 1

/** Lunes de la semana del día dado. */
export const weekStart = (day: Day) => addDays(day, 1 - isoWeekday(day))

export const weekDays = (day: Day): Day[] => Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i))

/** ¿Le toca a esta tarea el día dado? Las de "una vez" tocan desde su fecha hasta que se hacen. */
export function isDue(r: Repeat, day: Day, doneBefore = false): boolean {
  if (day < r.start_date) return false
  switch (r.repeat_kind) {
    case 'daily':
      return true
    case 'weekly':
      return r.weekdays.includes(isoWeekday(day))
    case 'every_n':
      return !!r.every_n_days && diffDays(r.start_date, day) % r.every_n_days === 0
    case 'once':
      return !doneBefore
  }
}

export function repeatLabel(r: Repeat): string {
  switch (r.repeat_kind) {
    case 'daily':
      return 'Cada día'
    case 'once':
      return 'Una vez'
    case 'every_n':
      return `Cada ${r.every_n_days} días`
    case 'weekly': {
      const names = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
      const days = [...r.weekdays].sort((a, b) => a - b)
      if (days.length === 7) return 'Cada día'
      if (days.join() === '1,2,3,4,5') return 'De lunes a viernes'
      if (days.join() === '6,7') return 'Fines de semana'
      return days.map((d) => names[d - 1]).join(' · ')
    }
  }
}

/**
 * Racha: días seguidos (hasta hoy) en los que la persona hizo al menos una tarea.
 * Si hoy aún no ha hecho nada, la racha de ayer sigue viva.
 */
export function streak(doneDays: Iterable<Day>, today: Day): number {
  const set = new Set(doneDays)
  let day = set.has(today) ? today : addDays(today, -1)
  let n = 0
  while (set.has(day)) {
    n++
    day = addDays(day, -1)
  }
  return n
}
