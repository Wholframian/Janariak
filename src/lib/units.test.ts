import { describe, expect, it } from 'vitest'
import { convertQuantity, formatQuantity, scaleQuantity } from './units'

describe('scaleQuantity', () => {
  it('escala proporcionalmente a las raciones', () => {
    expect(scaleQuantity(400, 4, 2)).toBe(200)
    expect(scaleQuantity(3, 4, 6)).toBe(4.5)
  })
  it('mantiene "al gusto" como null', () => {
    expect(scaleQuantity(null, 4, 2)).toBeNull()
  })
  it('rechaza raciones base no válidas', () => {
    expect(() => scaleQuantity(1, 0, 2)).toThrow()
  })
})

describe('formatQuantity', () => {
  it('usa fracciones amables en unidades contables', () => {
    expect(formatQuantity(0.5, 'ud')).toBe('½')
    expect(formatQuantity(1.5, 'ud')).toBe('1½')
    expect(formatQuantity(0.75, 'diente')).toBe('¾')
    expect(formatQuantity(2.33, 'ud')).toBe('2⅓')
  })
  it('nunca muestra 0 para una cantidad positiva contable', () => {
    expect(formatQuantity(0.1, 'ud')).toBe('1')
  })
  it('redondea pesos y volúmenes', () => {
    expect(formatQuantity(133.333, 'g')).toBe('133')
    expect(formatQuantity(12.345, 'ml')).toBe('12,3')
    expect(formatQuantity(0.255, 'kg')).toBe('0,26')
  })
  it('devuelve cadena vacía para "al gusto"', () => {
    expect(formatQuantity(null, 'pizca')).toBe('')
  })
})

describe('convertQuantity', () => {
  const g = { code: 'g', kind: 'mass' as const, to_base: 1 }
  const kg = { code: 'kg', kind: 'mass' as const, to_base: 1000 }
  const ud = { code: 'ud', kind: 'count' as const, to_base: 1 }
  it('convierte dentro del mismo tipo', () => {
    expect(convertQuantity(0.2, kg, g)).toBe(200)
    expect(convertQuantity(500, g, kg)).toBe(0.5)
  })
  it('no convierte entre tipos distintos', () => {
    expect(convertQuantity(2, ud, g)).toBeNull()
  })
})
