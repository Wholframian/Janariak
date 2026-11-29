import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { BottomSheet } from '@/components/BottomSheet'
import { searchIngredients, type Category } from '@/features/catalog/api'
import { parseItem } from '@/lib/parseItem'
import { formatQuantity } from '@/lib/units'
import { ItemTile } from './ItemTile'
import { useAddItem } from './hooks'
import type { ListItem } from './api'

interface Props {
  open: boolean
  onClose: () => void
  listId: string
  householdId: string
  categories: Map<number, Category>
  pending: ListItem[]
}

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms)
    return () => window.clearTimeout(t)
  }, [value, ms])
  return v
}

export function AddItemSheet({ open, onClose, listId, householdId, categories, pending }: Props) {
  const [text, setText] = useState('')
  const [flash, setFlash] = useState<string | null>(null)
  const parsed = useMemo(() => parseItem(text), [text])
  const q = useDebounced(parsed.query, 180)
  const add = useAddItem(listId)

  const { data: hits = [] } = useQuery({
    queryKey: ['ingredient-search', householdId, q],
    queryFn: () => searchIngredients(q, householdId),
    enabled: open && q.length >= 2,
    staleTime: 60_000,
  })

  useEffect(() => {
    if (!flash) return
    const t = window.setTimeout(() => setFlash(null), 1500)
    return () => window.clearTimeout(t)
  }, [flash])

  const close = () => {
    setText('')
    onClose()
  }

  const done = (name: string) => {
    setFlash(`${name} añadido`)
    setText('')
  }

  const addIngredient = (id: string, name: string, defaultUnit: string | null) =>
    add.mutate(
      { ingredientId: id, quantity: parsed.quantity, unit: parsed.quantity != null ? (parsed.unit ?? defaultUnit) : null },
      { onSuccess: () => done(name) },
    )

  const addFree = () => {
    const name = parsed.query.charAt(0).toUpperCase() + parsed.query.slice(1)
    add.mutate({ customName: name, quantity: parsed.quantity, unit: parsed.unit }, { onSuccess: () => done(name) })
  }

  const pendingIds = new Set(pending.map((p) => p.ingredient_id))
  const exact = hits.some((h) => h.name.toLowerCase() === parsed.query.toLowerCase())
  const amount =
    parsed.quantity != null ? `${formatQuantity(parsed.quantity, parsed.unit)}${parsed.unit ? ` ${parsed.unit}` : ''}` : null

  return (
    <BottomSheet open={open} onClose={close} title="Añadir a la lista" tall>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const first = hits[0]
          if (first) addIngredient(first.id, first.name, first.default_unit)
          else if (parsed.query) addFree()
        }}
        className="sticky top-0 z-10 bg-white pb-3"
      >
        <label className="flex items-center gap-2 rounded-xl border border-stone-300 px-3 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-100">
          <Search className="size-5 text-stone-400" />
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ej.: 2 kg patatas, leche, pan…"
            className="w-full bg-transparent py-3 text-base outline-none"
            enterKeyHint="done"
            aria-label="Buscar artículo"
          />
        </label>
        <p className="mt-1 h-5 text-sm text-brand-700" role="status">
          {flash ?? (amount ? `Cantidad: ${amount}` : '')}
        </p>
      </form>

      {parsed.query.length >= 2 ? (
        <div className="grid grid-cols-3 gap-2 pb-4 sm:grid-cols-4 md:grid-cols-5">
          {hits.map((h) => (
            <ItemTile
              key={h.id}
              icon={h.icon}
              name={h.name}
              note={pendingIds.has(h.id) ? 'ya en la lista' : null}
              color={categories.get(h.category_id)?.color ?? '#9E9E9E'}
              variant="suggestion"
              onTap={() => addIngredient(h.id, h.name, h.default_unit)}
            />
          ))}
          {!exact && (
            <button
              type="button"
              onClick={addFree}
              className="flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-stone-300 p-2 text-center text-stone-600"
            >
              <Plus className="size-7" />
              <span className="line-clamp-2 text-[13px] font-semibold leading-tight">Añadir «{parsed.query}»</span>
            </button>
          )}
        </div>
      ) : (
        <p className="py-6 text-center text-sm text-stone-500">
          Escribe para buscar. Puedes poner la cantidad delante, como «6 huevos» o «1 kg naranjas».
        </p>
      )}
      {add.error && (
        <p role="alert" className="pb-4 text-sm text-red-700">
          No se pudo añadir: {add.error.message}
        </p>
      )}
    </BottomSheet>
  )
}
