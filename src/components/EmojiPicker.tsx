import { useState } from 'react'
import { lastEmoji } from '@/lib/emoji'

const GROUPS: { icon: string; name: string; emojis: string }[] = [
  { icon: '🏡', name: 'Familia y casa', emojis: '🏡 👨‍👩‍👧‍👦 👶 🍼 👧 👦 👩 👨 👵 👴 🤰 🧸 🛝 🐶 🐱 🐾 🧹 🧺 🛁 🛏️ 🛋️ 🔧 🔨 🪴 🌳 📦 🔑 🚪 🗑️ 💡' },
  { icon: '🏫', name: 'Cole y trabajo', emojis: '🏫 🎒 📚 📖 ✏️ 📝 🎓 🧮 🔬 🎨 🖍️ 🚌 👩‍🏫 💼 💻 🖥️ 📞 📧 📅 📊 🏢 🏭 👷 👩‍⚕️ 👩‍🍳 🤝 🌙 ☀️ ⏰ 💶' },
  { icon: '🩺', name: 'Salud y cuidado', emojis: '🩺 🏥 🦷 💊 💉 🩹 🌡️ 🤒 🤧 👓 👂 🦴 🫀 🧠 🩸 🚑 🧘 💆 💇 💅 💈 🧴 😴 ❤️' },
  { icon: '⚽', name: 'Deporte', emojis: '⚽ 🏀 🏐 🎾 🏓 🏸 🏉 🤾 🏊 🏄 🚴 🏃 🥾 ⛰️ 🧗 🏋️ 🤸 🩰 💃 🥋 🥊 ⛸️ ⛷️ 🏂 🛹 🛼 🐎 🏆 🥇 🎽' },
  { icon: '🎉', name: 'Fiestas y ocio', emojis: '🎉 🎂 🎁 🎈 🥳 💍 💒 🎄 🎃 👑 🎆 🐣 🎭 🎬 🍿 🎤 🎵 🎹 🎸 🥁 🎻 🎮 🎲 🧩 🎳 🎪 🎡 🎢 🎟️ 📷 🎣 🧶' },
  { icon: '✈️', name: 'Viajes', emojis: '✈️ 🚗 🚕 🚂 🚇 🚢 ⛵ 🏍️ 🚲 🛴 🧳 🗺️ 🧭 🏖️ 🏝️ 🏕️ ⛺ 🏔️ 🏨 🏰 🗽 🌍 🌊 ❄️ ⛽ 🅿️' },
  { icon: '🍽️', name: 'Comida y compras', emojis: '🍽️ 🍳 🥐 ☕ 🥗 🍕 🍔 🍣 🥘 🍝 🍦 🍰 🍻 🍷 🥂 🧃 🍎 🥦 🛒 🛍️ 👕 👟 👗 🏪 💳 🧾' },
  { icon: '📌', name: 'Otros', emojis: '📌 🏷️ ⭐ 🌟 💖 💚 💙 💛 💜 ✅ ❗ ❓ 🔔 🔥 🌈 🌸 🍀 🌧️ ⚡ 💰 🏦 🏛️ ⚖️ 🗳️ ⛪ 🙏 ♻️ 🚀 🦄 🦖' },
]
const LISTS = GROUPS.map((g) => g.emojis.split(' '))

/** Elegir emoji por temas, o escribir cualquier otro con el teclado del móvil. */
export function EmojiPicker({ value, onChange }: { value: string; onChange: (emoji: string) => void }) {
  // Se abre por el tema del emoji que ya está puesto
  const [group, setGroup] = useState(() => Math.max(0, LISTS.findIndex((l) => l.includes(value))))
  const [typed, setTyped] = useState('')

  function type(text: string) {
    const emoji = lastEmoji(text)
    setTyped(emoji ?? text)
    if (emoji) onChange(emoji)
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-stone-50 p-2 ring-1 ring-stone-200">
      <div className="grid grid-cols-8 gap-1">
        {GROUPS.map((g, i) => (
          <button
            key={g.name}
            type="button"
            onClick={() => setGroup(i)}
            aria-label={g.name}
            aria-pressed={group === i}
            className={`flex h-9 items-center justify-center rounded-lg text-lg transition active:scale-90 ${group === i ? 'bg-white shadow-sm ring-1 ring-stone-300' : 'opacity-60 hover:opacity-100'}`}
          >
            {g.icon}
          </button>
        ))}
      </div>
      <p className="px-1 text-xs font-semibold text-stone-500">{GROUPS[group].name}</p>
      <div className="grid h-44 grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] content-start justify-items-center gap-1 overflow-y-auto p-0.5">
        {LISTS[group].map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => {
              setTyped('')
              onChange(e)
            }}
            aria-pressed={value === e}
            className={`size-10 rounded-xl text-xl transition active:scale-90 ${value === e ? 'bg-brand-100 ring-2 ring-brand-500' : 'hover:bg-stone-100'}`}
          >
            {e}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 px-1 text-sm text-stone-600">
        <span className="flex-1">¿Otro? Ponlo con tu teclado</span>
        <input
          value={typed}
          onChange={(e) => type(e.target.value)}
          placeholder="🙂"
          autoComplete="off"
          aria-label="Otro emoticono"
          className="w-16 rounded-xl border border-stone-300 bg-white px-2 py-1.5 text-center text-xl outline-none placeholder:opacity-30 focus:border-brand-500"
        />
      </label>
    </div>
  )
}
