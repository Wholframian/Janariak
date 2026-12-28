// Un emoji entero: banderas, teclas (3️⃣) y dibujos con tono de piel o compuestos (👨‍👩‍👧)
const PICTURE = '\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})?[\\u{E0020}-\\u{E007F}]*'
const EMOJI = new RegExp(`\\p{Regional_Indicator}{2}|[0-9#*]\\uFE0F?\\u20E3|${PICTURE}(?:\\u200D${PICTURE})*`, 'gu')

/** Último emoji de un texto, o null si no hay. */
export const lastEmoji = (text: string): string | null => text.match(EMOJI)?.at(-1) ?? null
