import { describe, expect, it } from 'vitest'
import { parseItem } from './parseItem'

describe('parseItem', () => {
  it('entiende cantidad y unidad delante', () => {
    expect(parseItem('2 kg patatas')).toEqual({ query: 'patatas', quantity: 2, unit: 'kg' })
    expect(parseItem('500g carne picada')).toEqual({ query: 'carne picada', quantity: 500, unit: 'g' })
    expect(parseItem('1,5 litros leche')).toEqual({ query: 'leche', quantity: 1.5, unit: 'l' })
  })
  it('entiende un número sin unidad', () => {
    expect(parseItem('3 huevos')).toEqual({ query: 'huevos', quantity: 3, unit: null })
    expect(parseItem('12 huevos camperos')).toEqual({ query: 'huevos camperos', quantity: 12, unit: null })
  })
  it('entiende la cantidad detrás', () => {
    expect(parseItem('leche 2l')).toEqual({ query: 'leche', quantity: 2, unit: 'l' })
    expect(parseItem('tomates 4')).toEqual({ query: 'tomates', quantity: 4, unit: null })
  })
  it('deja el texto tal cual si no hay cantidad', () => {
    expect(parseItem('  papel de cocina ')).toEqual({ query: 'papel de cocina', quantity: null, unit: null })
    expect(parseItem('7up')).toEqual({ query: '7up', quantity: null, unit: null })
  })
})
