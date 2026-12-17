import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChefHat, Plus, Search, ShoppingCart } from 'lucide-react'
import { BottomSheet } from '@/components/BottomSheet'
import { ComidasNav } from '@/components/ComidasNav'
import { FullScreenSpinner } from '@/components/FullScreenSpinner'
import { searchIngredients, useCategories, useUnits, type Category } from '@/features/catalog/api'
import { CategoryChips } from '@/features/catalog/CategoryChips'
import { useCatalogSearch } from '@/features/catalog/useCatalogSearch'
import { useProfile } from '@/features/household/api'
import { addItem, fetchLists } from '@/features/lists/api'
import { ItemTile } from '@/features/lists/ItemTile'
import { parseItem } from '@/lib/parseItem'
import { pantryKey, removePantryItem, setPantryItem, usePantry, usePantryRealtime, type PantryItem } from './api'

const FALLBACK: Category = { id: -1, slug: 'otros', name: 'Otros', color: '#9E9E9E', icon: 'package', sort_order: 999 }

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms)
    return () => window.clearTimeout(t)
  }, [value, ms])
  return v
}

export function PantryPage() {
  const { data: profile } = useProfile()
  const householdId = profile?.default_household_id ?? undefined
  const pantry = usePantry(householdId)
  usePantryRealtime(householdId)
  const { data: categoryList = [], isPending: catsPending } = useCategories()
  const categories = useMemo(() => new Map(categoryList.map((c) => [c.id, c])), [categoryList])
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<PantryItem | null>(null)

  const groups = useMemo(() => {
    const byCat = new Map<number, PantryItem[]>()
    for (const it of pantry.data ?? []) byCat.set(it.ingredient.category_id, [...(byCat.get(it.ingredient.category_id) ?? []), it])
    return [...byCat.entries()]
      .map(([id, its]) => ({ category: categories.get(id) ?? FALLBACK, items: its.sort((a, b) => a.ingredient.name.localeCompare(b.ingredient.name, 'es')) }))
      .sort((a, b) => a.category.sort_order - b.category.sort_order)
  }, [pantry.data, categories])

  if (!householdId || pantry.isPending || catsPending) return <FullScreenSpinner />
  if (pantry.error) return <p role="alert" className="mt-8 text-center text-red-700">No se pudo cargar la despensa: {pantry.error.message}</p>

  const count = pantry.data.length

  return (
    <section className="flex flex-col gap-5">
      <ComidasNav />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Despensa</h1>
        <Link to="/recetas?ver=sugerencias" className="flex items-center gap-1 rounded-full bg-brand-100 px-3 py-2 text-sm font-semibold text-brand-800">
          <ChefHat className="size-4" /> ¿Qué cocino?
        </Link>
      </div>

      {count === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center text-stone-500 shadow-sm ring-1 ring-stone-200">
          <p className="text-4xl">🧺</p>
          <p className="mt-2 font-semibold text-stone-700">La despensa está vacía</p>
          <p className="text-sm">Lo que marques como comprado en la lista entra aquí solo. También puedes añadir lo que ya tienes en casa.</p>
        </div>
      ) : (
        <>
          <p className="-mt-3 text-sm text-stone-500">
            {count} {count === 1 ? 'cosa' : 'cosas'} en casa · toca para cambiar la cantidad o marcar que se ha acabado
          </p>
          {groups.map(({ category, items }) => (
            <div key={category.id} className="flex flex-col gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-stone-600">
                <span className="size-3 rounded-full" style={{ backgroundColor: category.color }} aria-hidden />
                {category.name}
              </h2>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
                {items.map((it) => (
                  <ItemTile
                    key={it.id}
                    icon={it.ingredient.icon}
                    name={it.ingredient.name}
                    quantity={it.quantity}
                    unit={it.unit_code}
                    color={category.color}
                    variant="suggestion"
                    onTap={() => setEditing(it)}
                  />
                ))}
              </div>
            </div>
          ))}
        </>
      )}

      <div className="sticky bottom-0 -mx-4 flex items-center gap-2 bg-gradient-to-t from-stone-50 via-stone-50 to-stone-50/0 px-4 pb-2 pt-4 md:-mx-8 md:px-8 md:pb-4">
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex flex-1 items-center gap-2 rounded-2xl bg-white px-4 py-3 text-left text-stone-500 shadow-md ring-1 ring-stone-200"
        >
          <Search className="size-5" aria-hidden /> Tengo en casa…
        </button>
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg hover:bg-brand-800"
          aria-label="Añadir a la despensa"
        >
          <Plus className="size-6" />
        </button>
      </div>

      <AddPantrySheet open={adding} onClose={() => setAdding(false)} householdId={householdId} categories={categories} pantry={pantry.data} />
      <BottomSheet open={editing != null} onClose={() => setEditing(null)} title={editing ? `${editing.ingredient.icon ?? ''} ${editing.ingredient.name}`.trim() : ''}>
        {editing && <EditPantryForm key={editing.id} item={editing} householdId={householdId} onClose={() => setEditing(null)} />}
      </BottomSheet>
    </section>
  )
}

function AddPantrySheet({
  open,
  onClose,
  householdId,
  categories,
  pantry,
}: {
  open: boolean
  onClose: () => void
  householdId: string
  categories: Map<number, Category>
  pantry: PantryItem[]
}) {
  const qc = useQueryClient()
  const [text, setText] = useState('')
  const [flash, setFlash] = useState<string | null>(null)
  const parsed = useMemo(() => parseItem(text), [text])
  const q = useDebounced(parsed.query, 180)
  const [cat, setCat] = useState<number | null>(null)
  const local = useCatalogSearch(parsed.query, cat)
  const { data: remote = [] } = useQuery({
    queryKey: ['ingredient-search', householdId, q],
    queryFn: () => searchIngredients(q, householdId),
    enabled: open && !local.ready && q.length >= 2,
    staleTime: 60_000,
  })
  const hits = local.ready ? local.results : remote
  const sortedCats = useMemo(() => [...categories.values()].sort((a, b) => a.sort_order - b.sort_order), [categories])
  const save = useMutation({
    mutationFn: (v: { id: string; name: string; unit: string | null }) =>
      setPantryItem(householdId, v.id, parsed.quantity, parsed.quantity != null ? (parsed.unit ?? v.unit) : null),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: pantryKey(householdId) })
      qc.invalidateQueries({ queryKey: ['suggestions'] })
      qc.invalidateQueries({ queryKey: ['availability'] })
      setFlash(`${v.name} en la despensa`)
      setText('')
    },
  })
  useEffect(() => {
    if (!flash) return
    const t = window.setTimeout(() => setFlash(null), 1500)
    return () => window.clearTimeout(t)
  }, [flash])

  const have = new Set(pantry.map((p) => p.ingredient_id))
  const close = () => {
    setText('')
    setCat(null)
    onClose()
  }

  return (
    <BottomSheet open={open} onClose={close} title="Añadir a la despensa" tall>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          const h = parsed.query ? hits[0] : undefined
          if (h) save.mutate({ id: h.id, name: h.name, unit: h.default_unit })
        }}
        className="sticky top-0 z-10 bg-white pb-3"
      >
        <label className="flex items-center gap-2 rounded-xl border border-stone-300 px-3 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-100">
          <Search className="size-5 text-stone-400" />
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ej.: 1 kg arroz, huevos…"
            className="w-full bg-transparent py-3 text-base outline-none"
            enterKeyHint="done"
            aria-label="Buscar ingrediente"
          />
        </label>
        <p className="mt-1 h-5 text-sm text-brand-700" role="status">
          {flash ?? ''}
        </p>
        {local.ready && <CategoryChips categories={sortedCats} counts={local.counts} value={cat} onChange={setCat} />}
      </form>
      {parsed.query.length >= 1 || cat != null ? (
        <div className="grid grid-cols-3 gap-2 pb-4 sm:grid-cols-4 md:grid-cols-5">
          {hits.map((h) => (
            <ItemTile
              key={h.id}
              icon={h.icon}
              name={h.name}
              note={have.has(h.id) ? 'ya en casa' : null}
              color={categories.get(h.category_id)?.color ?? '#9E9E9E'}
              variant="suggestion"
              onTap={() => save.mutate({ id: h.id, name: h.name, unit: h.default_unit })}
            />
          ))}
          {hits.length === 0 && <p className="col-span-full py-4 text-center text-sm text-stone-500">No está en el catálogo.</p>}
        </div>
      ) : (
        <p className="py-6 text-center text-sm text-stone-500">
          Escribe lo que tienes o elige una sección. Si pones la cantidad delante («2 l leche») la guardo; si no, queda como «hay».
        </p>
      )}
      {save.error && <p className="pb-4 text-sm text-red-700">No se pudo guardar: {save.error.message}</p>}
    </BottomSheet>
  )
}

function EditPantryForm({ item, householdId, onClose }: { item: PantryItem; householdId: string; onClose: () => void }) {
  const qc = useQueryClient()
  const { data: units = [] } = useUnits()
  const lists = useQuery({ queryKey: ['lists'], queryFn: fetchLists })
  const [quantity, setQuantity] = useState(item.quantity?.toString().replace('.', ',') ?? '')
  const [unit, setUnit] = useState(item.unit_code ?? item.ingredient.default_unit ?? '')
  const refresh = () => {
    qc.invalidateQueries({ queryKey: pantryKey(householdId) })
    qc.invalidateQueries({ queryKey: ['suggestions'] })
    qc.invalidateQueries({ queryKey: ['availability'] })
  }

  const save = useMutation({
    mutationFn: () => {
      const q = quantity.trim() ? Number(quantity.replace(',', '.')) : null
      const valid = q != null && Number.isFinite(q) && q > 0 ? q : null
      return setPantryItem(householdId, item.ingredient_id, valid, valid != null && unit ? unit : null)
    },
    onSuccess: () => {
      refresh()
      onClose()
    },
  })
  const finished = useMutation({
    mutationFn: async (toList: boolean) => {
      await removePantryItem(item.id)
      const listId = lists.data?.[0]?.id
      if (toList && listId) await addItem({ listId, ingredientId: item.ingredient_id })
    },
    onSuccess: () => {
      refresh()
      qc.invalidateQueries({ queryKey: ['list-items'] })
      qc.invalidateQueries({ queryKey: ['lists'] })
      onClose()
    },
  })

  const field = 'w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base outline-none focus:border-brand-600'
  const listName = lists.data?.[0]?.name ?? 'la lista'

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate()
      }}
      className="flex flex-col gap-3 pb-2"
    >
      <div className="grid grid-cols-2 gap-2">
        <label className="flex min-w-0 flex-col gap-1 text-sm font-medium text-stone-700">
          Cantidad
          <input inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="hay" className={field} />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-sm font-medium text-stone-700">
          Unidad
          <select value={unit} onChange={(e) => setUnit(e.target.value)} className={field}>
            <option value="">—</option>
            {units.map((u) => (
              <option key={u.code} value={u.code}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button type="submit" disabled={save.isPending} className="rounded-xl bg-brand-700 py-3 font-semibold text-white disabled:opacity-60">
        Guardar
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => finished.mutate(false)}
          disabled={finished.isPending}
          className="rounded-xl bg-stone-100 py-3 text-sm font-semibold text-stone-700"
        >
          Se ha acabado
        </button>
        <button
          type="button"
          onClick={() => finished.mutate(true)}
          disabled={finished.isPending || !lists.data?.length}
          className="flex items-center justify-center gap-1 rounded-xl bg-amber-100 py-3 text-sm font-semibold text-amber-900"
        >
          <ShoppingCart className="size-4" /> Acabado y a {listName}
        </button>
      </div>
      {(save.error || finished.error) && <p className="text-sm text-red-700">{(save.error ?? finished.error)?.message}</p>}
    </form>
  )
}
