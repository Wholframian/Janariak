import { describe, expect, it } from 'vitest'
import { buildIndex, normalize, searchIndex, stem } from './search'

const items = [
  { id: '1', name: 'Coca-Cola', category_id: 1, aliases: ['coca cola', 'cocacola'] },
  { id: '2', name: 'Coca-Cola Zero', category_id: 1, aliases: ['coca zero'] },
  { id: '3', name: 'Monster', category_id: 1, aliases: ['monsters'] },
  { id: '4', name: 'Limón', category_id: 2 },
  { id: '5', name: 'Tomate', category_id: 2 },
  { id: '6', name: 'Tomate frito', category_id: 3 },
  { id: '7', name: 'Ambientador de baño', category_id: 4 },
  { id: '8', name: 'Velas aromáticas', category_id: 4 },
  { id: '9', name: 'Pechuga de pollo', category_id: 5 },
  { id: '10', name: 'Crema de cacao', category_id: 3, aliases: ['nutella', 'nocilla'] },
]
const idx = buildIndex(items)
const names = (q: string, categoryId?: number) => searchIndex(idx, q, { categoryId }).map((i) => i.name)

describe('buscador del catálogo', () => {
  it('normaliza tildes y signos', () => {
    expect(normalize('  Limón  Coca-Cola ')).toBe('limon coca cola')
    expect(stem('limones')).toBe('limon')
    expect(stem('tomates')).toBe('tomate')
  })
  it('ignora tildes y plurales', () => {
    expect(names('limon')[0]).toBe('Limón')
    expect(names('limones')[0]).toBe('Limón')
    expect(names('tomates')[0]).toBe('Tomate')
  })
  it('encuentra marcas y alias', () => {
    expect(names('cocacola')[0]).toBe('Coca-Cola')
    expect(names('monsters')[0]).toBe('Monster')
    expect(names('nutella')).toEqual(['Crema de cacao'])
  })
  it('busca por palabras sueltas en cualquier orden', () => {
    expect(names('ambientador baño')).toEqual(['Ambientador de baño'])
    expect(names('pollo pechuga')).toEqual(['Pechuga de pollo'])
    expect(names('vela')[0]).toBe('Velas aromáticas')
  })
  it('tolera una letra mal escrita', () => {
    expect(names('ambientadr')).toContain('Ambientador de baño')
    expect(names('monstr')).toContain('Monster')
  })
  it('prioriza lo que empieza igual y filtra por sección', () => {
    expect(names('tomate')).toEqual(['Tomate', 'Tomate frito'])
    expect(names('tomate', 3)).toEqual(['Tomate frito'])
  })
})
