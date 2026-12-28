import { describe, expect, it } from 'vitest'
import { lastEmoji } from './emoji'

describe('lastEmoji', () => {
  it('se queda con el último emoji escrito', () => expect(lastEmoji('🎂🎻')).toBe('🎻'))
  it('no parte los emojis compuestos, con tono de piel ni las banderas', () => {
    expect(lastEmoji('👨‍👩‍👧‍👦')).toBe('👨‍👩‍👧‍👦')
    expect(lastEmoji('a👍🏽 ')).toBe('👍🏽')
    expect(lastEmoji('🇪🇸')).toBe('🇪🇸')
  })
  it('ignora letras y números', () => {
    expect(lastEmoji('hola 3')).toBeNull()
    expect(lastEmoji('')).toBeNull()
  })
})
