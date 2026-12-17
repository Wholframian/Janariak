import { describe, expect, it } from 'vitest'
import { addDays, diffDays, isDue, isoWeekday, repeatLabel, streak, weekDays, weekStart, type Repeat } from './recurrence'

const base: Repeat = { repeat_kind: 'daily', weekdays: [], every_n_days: null, start_date: '2026-12-14' }

describe('fechas', () => {
  it('suma días cruzando meses y años', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('cuenta días aunque cambie la hora', () => {
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2)
  })
  it('semana de lunes a domingo', () => {
    expect(isoWeekday('2026-12-17')).toBe(4) // jueves
    expect(weekStart('2026-12-20')).toBe('2026-12-14')
    expect(weekDays('2026-12-17')).toHaveLength(7)
    expect(weekDays('2026-12-17')[6]).toBe('2026-12-20')
  })
})

describe('isDue', () => {
  it('nada antes de empezar', () => {
    expect(isDue(base, '2026-12-13')).toBe(false)
    expect(isDue(base, '2026-12-14')).toBe(true)
  })
  it('días de la semana', () => {
    const r: Repeat = { ...base, repeat_kind: 'weekly', weekdays: [1, 3, 5] }
    expect(isDue(r, '2026-12-14')).toBe(true) // lunes
    expect(isDue(r, '2026-12-15')).toBe(false) // martes
    expect(isDue(r, '2026-12-18')).toBe(true) // viernes
  })
  it('cada N días', () => {
    const r: Repeat = { ...base, repeat_kind: 'every_n', every_n_days: 3 }
    expect(isDue(r, '2026-12-14')).toBe(true)
    expect(isDue(r, '2026-12-16')).toBe(false)
    expect(isDue(r, '2026-12-17')).toBe(true)
  })
  it('una vez: sigue pendiente hasta que se hace', () => {
    const r: Repeat = { ...base, repeat_kind: 'once' }
    expect(isDue(r, '2026-12-20')).toBe(true)
    expect(isDue(r, '2026-12-20', true)).toBe(false)
  })
})

describe('repeatLabel', () => {
  it('nombres amables', () => {
    expect(repeatLabel({ ...base, repeat_kind: 'weekly', weekdays: [1, 2, 3, 4, 5] })).toBe('De lunes a viernes')
    expect(repeatLabel({ ...base, repeat_kind: 'weekly', weekdays: [5, 1] })).toBe('L · V')
  })
})

describe('streak', () => {
  it('cuenta días seguidos', () => {
    expect(streak(['2026-12-15', '2026-12-16', '2026-12-17'], '2026-12-17')).toBe(3)
  })
  it('la racha de ayer sigue viva hoy', () => {
    expect(streak(['2026-12-15', '2026-12-16'], '2026-12-17')).toBe(2)
  })
  it('un hueco la corta', () => {
    expect(streak(['2026-12-14', '2026-12-16', '2026-12-17'], '2026-12-17')).toBe(2)
    expect(streak(['2026-12-14'], '2026-12-17')).toBe(0)
  })
})
