import { describe, expect, it } from 'vitest'
import { monthGrid, occursOn, startsOn, type EventTiming } from './recurrence'

const e = (p: Partial<EventTiming>): EventTiming => ({ start_date: '2027-01-05', end_date: null, repeat_kind: 'none', repeat_until: null, ...p })

describe('eventos', () => {
  it('semanal hasta una fecha', () => {
    const piano = e({ repeat_kind: 'weekly', repeat_until: '2027-01-31' })
    const enero = ['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26']
    for (const d of enero) expect(startsOn(piano, d)).toBe(true)
    expect(startsOn(piano, '2027-01-06')).toBe(false)
    expect(startsOn(piano, '2027-02-02')).toBe(false)
  })
  it('jornada de lunes a viernes', () => {
    const curro = e({ start_date: '2027-01-04', repeat_kind: 'weekly', weekdays: [1, 2, 3, 4, 5] })
    expect(startsOn(curro, '2027-01-08')).toBe(true) // viernes
    expect(startsOn(curro, '2027-01-09')).toBe(false) // sábado
  })
  it('cumpleaños cada año', () => {
    const cumple = e({ start_date: '2020-03-14', repeat_kind: 'yearly' })
    expect(startsOn(cumple, '2027-03-14')).toBe(true)
    expect(startsOn(cumple, '2027-04-14')).toBe(false)
  })
  it('mensual el mismo día', () => {
    expect(startsOn(e({ repeat_kind: 'monthly' }), '2027-03-05')).toBe(true)
  })
  it('varios días', () => {
    const viaje = e({ end_date: '2027-01-07' })
    expect(occursOn(viaje, '2027-01-06')).toBe(true)
    expect(occursOn(viaje, '2027-01-08')).toBe(false)
  })
})

describe('monthGrid', () => {
  it('empieza en lunes y cubre el mes', () => {
    const g = monthGrid('2026-12-17')
    expect(g[0]).toBe('2026-11-30')
    expect(g).toContain('2026-12-31')
    expect(g.length % 7).toBe(0)
  })
  it('febrero que empieza en lunes cabe en 4 semanas', () => {
    expect(monthGrid('2027-02-10')).toHaveLength(28)
  })
})
