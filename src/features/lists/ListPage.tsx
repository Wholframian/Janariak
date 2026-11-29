import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Plus } from 'lucide-react'
import { FullScreenSpinner } from '@/components/FullScreenSpinner'
import { useCategories, type Category } from '@/features/catalog/api'
import { fetchList, itemCategoryId, itemIcon, itemName, type ListItem } from './api'
import { useAddItem, useListItems, useListRealtime, useToggleItem } from './hooks'
import { ItemTile } from './ItemTile'
import { AddItemSheet } from './AddItemSheet'
import { EditItemSheet } from './EditItemSheet'

const FALLBACK: Category = { id: -1, slug: 'otros', name: 'Otros', color: '#9E9E9E', icon: 'package', sort_order: 999 }

export function ListPage() {
  const { listId = '' } = useParams()
  const list = useQuery({ queryKey: ['list', listId], queryFn: () => fetchList(listId) })
  const items = useListItems(listId)
  const { data: categoryList = [], isPending: categoriesPending } = useCategories()
  useListRealtime(listId)

  const toggle = useToggleItem(listId)
  const readd = useAddItem(listId)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<ListItem | null>(null)

  const categories = useMemo(() => new Map(categoryList.map((c) => [c.id, c])), [categoryList])
  const all = items.data ?? []
  const pending = all.filter((i) => !i.is_checked)
  const recent = all
    .filter((i) => i.is_checked)
    .sort((a, b) => (b.checked_at ?? '').localeCompare(a.checked_at ?? ''))
    // Si algo comprado se ha vuelto a añadir, no lo repetimos en recientes
    .filter((i) => !pending.some((p) => (p.ingredient_id ?? p.custom_name) === (i.ingredient_id ?? i.custom_name)))

  const groups = useMemo(() => {
    const byCat = new Map<number, ListItem[]>()
    for (const it of pending) {
      const id = itemCategoryId(it) ?? FALLBACK.id
      byCat.set(id, [...(byCat.get(id) ?? []), it])
    }
    return [...byCat.entries()]
      .map(([id, its]) => ({ category: categories.get(id) ?? FALLBACK, items: its.sort((a, b) => itemName(a).localeCompare(itemName(b), 'es')) }))
      .sort((a, b) => a.category.sort_order - b.category.sort_order)
  }, [pending, categories])

  if (list.isPending || items.isPending || categoriesPending) return <FullScreenSpinner />
  if (list.error || items.error)
    return (
      <p role="alert" className="mt-8 text-center text-red-700">
        No se pudo cargar la lista: {(list.error ?? items.error)?.message}
      </p>
    )

  return (
    <section className="flex flex-col gap-5 pb-24">
      <div className="flex items-center gap-2">
        <Link to="/" className="-ml-2 rounded-full p-2 text-stone-600 hover:bg-stone-200" aria-label="Volver a las listas">
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="text-2xl font-bold">
          {list.data.emoji} {list.data.name}
        </h1>
      </div>

      {pending.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center text-stone-500 shadow-sm ring-1 ring-stone-200">
          <p className="text-4xl">🎉</p>
          <p className="mt-2 font-semibold text-stone-700">¡Todo comprado!</p>
          <p className="text-sm">Pulsa + para añadir algo.</p>
        </div>
      ) : (
        groups.map(({ category, items: its }) => (
          <div key={category.id} className="flex flex-col gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-stone-600">
              <span className="size-3 rounded-full" style={{ backgroundColor: category.color }} aria-hidden />
              {category.name}
            </h2>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {its.map((it) => (
                <ItemTile
                  key={it.id}
                  icon={itemIcon(it)}
                  name={itemName(it)}
                  quantity={it.quantity}
                  unit={it.unit_code}
                  note={it.note}
                  color={category.color}
                  variant="pending"
                  onTap={() => toggle.mutate({ id: it.id, checked: true })}
                  onLongPress={() => setEditing(it)}
                />
              ))}
            </div>
          </div>
        ))
      )}

      {pending.length > 0 && <p className="text-center text-xs text-stone-500">Toca para marcar como comprado · mantén pulsado para editar</p>}

      {recent.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-stone-500">Comprado recientemente</h2>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {recent.map((it) => (
              <ItemTile
                key={it.id}
                icon={itemIcon(it)}
                name={itemName(it)}
                color="#9E9E9E"
                variant="recent"
                onTap={() =>
                  readd.mutate({
                    ingredientId: it.ingredient_id,
                    customName: it.ingredient_id ? null : it.custom_name,
                    quantity: it.quantity,
                    unit: it.unit_code,
                  })
                }
              />
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setAdding(true)}
        className="fixed bottom-[calc(env(safe-area-inset-bottom)+5rem)] right-[max(1rem,calc(50vw-21rem))] flex size-14 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg transition hover:bg-brand-800 active:scale-95"
        aria-label="Añadir artículo"
      >
        <Plus className="size-7" />
      </button>

      <AddItemSheet
        open={adding}
        onClose={() => setAdding(false)}
        listId={listId}
        householdId={list.data.household_id}
        categories={categories}
        pending={pending}
      />
      <EditItemSheet item={editing} listId={listId} onClose={() => setEditing(null)} />
    </section>
  )
}
