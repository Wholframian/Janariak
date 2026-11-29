import { describe, expect, it } from 'vitest'
import { parseTime } from './time'
import { formatDuration } from './time'

describe('parseTime', () => {
  it('entiende minutos, segundos y m:ss', () => {
    expect(parseTime('20')).toBe(1200)
    expect(parseTime('1,5')).toBe(90)
    expect(parseTime('1:30')).toBe(90)
    expect(parseTime('5 seg')).toBe(5)
    expect(parseTime('10s')).toBe(10)
    expect(parseTime('3 min')).toBe(180)
    expect(parseTime('')).toBeNull()
    expect(parseTime('mucho')).toBeNull()
  })
})

describe('formatDuration', () => {
  it('muestra segundos y minutos de forma legible', () => {
    expect(formatDuration(5)).toBe('5 seg')
    expect(formatDuration(90)).toBe('1 min 30 seg')
    expect(formatDuration(1200)).toBe('20 min')
    expect(formatDuration(5400)).toBe('1 h 30 min')
  })
})
