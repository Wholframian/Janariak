import { describe, expect, it } from 'vitest'
import { fitWeek, isoWeek, layoutWeek, monthGrid, occursOn, startsOn, type EventTiming } from './recurrence'
import { diffDays } from '@/features/chores/recurrence'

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

describe('vista de mes', () => {
  const semana = Array.from({ length: 7 }, (_, i) => `2027-04-${String(12 + i).padStart(2, '0')}`) // lunes 12 a domingo 18
  const ev = (title: string, p: Partial<EventTiming> & { start_time?: string | null }) => ({ title, start_time: null, ...e(p), ...p })

  it('un viaje de varios días es una sola barra y se corta al cambiar de semana', () => {
    const viaje = ev('Benidorm', { start_date: '2027-04-10', end_date: '2027-04-14' })
    const [s] = layoutWeek([viaje], semana)
    expect(s).toMatchObject({ from: 0, to: 2, lane: 0, cutStart: true, cutEnd: false })
  })

  it('los eventos que se repiten salen en cada día y no se pisan con las barras', () => {
    const viaje = ev('Benidorm', { start_date: '2027-04-13', end_date: '2027-04-15' })
    const gym = ev('Gimnasia', { start_date: '2027-04-12', repeat_kind: 'weekly', weekdays: [1, 2, 3], start_time: '18:00' })
    const segs = layoutWeek([gym, viaje], semana)
    expect(segs[0]).toMatchObject({ item: viaje, from: 1, to: 3, lane: 0 })
    expect(segs.filter((s) => s.item === gym).map((s) => [s.from, s.lane])).toEqual([
      [0, 0],
      [1, 1],
      [2, 1],
    ])
  })

  it('si no cabe todo, deja sitio para «+N»', () => {
    const muchos = ['a', 'b', 'c', 'd'].map((t) => ev(t, { start_date: '2027-04-14' }))
    const { shown, hidden } = fitWeek(layoutWeek(muchos, semana), 7, 3)
    expect(shown.map((s) => s.item.title)).toEqual(['a', 'b'])
    expect(hidden[2]).toBe(2)
    expect(hidden[0]).toBe(0)
  })
})

describe('semana del año', () => {
  it('sigue la norma ISO', () => {
    expect(isoWeek('2026-12-17')).toBe(51)
    expect(isoWeek('2027-01-01')).toBe(53) // viernes: aún es la última semana de 2026
    expect(isoWeek('2027-01-04')).toBe(1)
    expect(isoWeek('2026-01-01')).toBe(1)
    expect(isoWeek('2024-12-30')).toBe(1)
  })
})

describe('eventos de varios días que cruzan de mes', () => {
  it('Benidorm del 29 de marzo al 4 de abril llega hasta el domingo', () => {
    const week = monthGrid('2027-04-01').slice(0, 7)
    const e = { title: 'Benidorm', start_date: '2027-03-29', end_date: '2027-04-04', repeat_kind: 'none' as const, repeat_until: null, start_time: null }
    const [seg] = layoutWeek([e], week)
    expect([seg.from, seg.to, seg.cutEnd]).toEqual([0, 6, false])
  })
  it('diffDays entre meses de distinta longitud', () => {
    expect(diffDays('2027-03-29', '2027-04-04')).toBe(6)
    expect(diffDays('2027-01-31', '2027-03-01')).toBe(29)
    expect(diffDays('2026-12-31', '2027-01-01')).toBe(1)
  })
})
