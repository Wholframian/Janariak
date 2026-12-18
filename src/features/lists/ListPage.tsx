import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ChevronDown, Plus, Search, Trash2 } from 'lucide-react'
import { PageSkeleton } from '@/components/Skeleton'
import { useCategories, type Category } from '@/features/catalog/api'
import { useCatalog } from '@/features/catalog/useCatalogSearch'
import { useMembers, useProfile, type HouseholdMember } from '@/features/household/api'
import { deleteList, fetchList, type CatalogIngredient, itemCategoryId, itemIcon, itemKey, itemName, type ListItem } from './api'
import { useAddItem, useListItems, useListRealtime, useToggleItem } from './hooks'
import { tick } from '@/lib/haptics'
import { FlipGrid } from '@/components/FlipGrid'
import { ItemTile } from './ItemTile'
import { AddItemSheet } from './AddItemSheet'
import { EditItemSheet } from './EditItemSheet'

const FALLBACK: Category = { id: -1, slug: 'otros', name: 'Otros', color: '#9E9E9E', icon: 'package', sort_order: 999 }
const UNKNOWN_COLOR = '#78716C'
const NEW_FOR_MS = 12 * 3600_000
const RECENT_MAX = 18
const COLLAPSED_KEY = 'janariak:collapsed'

function readCollapsed(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

function Section({
  id,
  title,
  dot,
  collapsed,
  onToggle,
  children,
}: {
  id: string
  title: string
  dot?: string
  collapsed: boolean
  onToggle: (id: string) => void
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => onToggle(id)}
        className="flex items-center gap-2 self-start text-sm font-bold uppercase tracking-wide text-stone-600"
        aria-expanded={!collapsed}
      >
        <ChevronDown className={`size-4 transition ${collapsed ? '-rotate-90' : ''}`} aria-hidden />
        {dot && <span className="size-3 rounded-full" style={{ backgroundColor: dot }} aria-hidden />}
        {title}
      </button>
      {!collapsed && children}
    </div>
  )
}

function Avatars({ members, me }: { members: HouseholdMember[]; me: string | undefined }) {
  if (members.length === 0) return null
  return (
    <div className="ml-auto flex -space-x-1.5">
      {members.map((m) => (
        <span
          key={m.user_id}
          title={m.user_id === me ? `${m.name} (tú)` : m.name}
          className="flex size-8 items-center justify-center rounded-full text-sm font-bold text-white ring-2 ring-stone-50"
          style={{ backgroundColor: m.color }}
        >
          {m.initial}
        </span>
      ))}
    </div>
  )
}

export function ListPage() {
  const { listId = '' } = useParams()
  const list = useQuery({ queryKey: ['list', listId], queryFn: () => fetchList(listId) })
  const items = useListItems(listId)
  const { data: catalogData } = useCatalog()
  const { data: categoryList = [], isPending: categoriesPending } = useCategories()
  const { data: profile } = useProfile()
  const { data: members = [] } = useMembers(list.data?.household_id)
  useListRealtime(listId)
  const qc = useQueryClient()
  const navigate = useNavigate()
  const remove = useMutation({
    mutationFn: () => deleteList(listId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lists'] })
      navigate('/listas', { replace: true })
    },
  })

  const toggle = useToggleItem(listId)
  const add = useAddItem(listId)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<ListItem | null>(null)
  const [collapsed, setCollapsed] = useState(readCollapsed)

  const toggleSection = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      try {
        localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]))
      } catch {
        /* sin almacenamiento: solo dura esta sesión */
      }
      return next
    })

  const me = profile?.id
  const categories = useMemo(() => new Map(categoryList.map((c) => [c.id, c])), [categoryList])
  const memberById = useMemo(() => new Map(members.map((m) => [m.user_id, m])), [members])
  const all = useMemo(() => items.data ?? [], [items.data])

  const pending = useMemo(() => {
    const catOrder = (it: ListItem) => (categories.get(itemCategoryId(it) ?? -1) ?? FALLBACK).sort_order
    return all
      .filter((i) => !i.is_checked)
      .sort((a, b) => catOrder(a) - catOrder(b) || itemName(a).localeCompare(itemName(b), 'es'))
  }, [all, categories])
  const pendingKeys = useMemo(() => new Set(pending.map(itemKey)), [pending])

  // Lo último comprado, sin repetir y sin lo que ya está pendiente
  const recent = useMemo(() => {
    const seen = new Set<string>()
    const out: ListItem[] = []
    for (const it of all) {
      if (!it.is_checked) continue
      const k = itemKey(it)
      if (seen.has(k) || pendingKeys.has(k)) continue
      seen.add(k)
      out.push(it)
      if (out.length === RECENT_MAX) break
    }
    return out
  }, [all, pendingKeys])

  const recentKeys = useMemo(() => new Set(recent.map(itemKey)), [recent])
  const catalogGroups = useMemo(() => {
    const byCat = new Map<number, CatalogIngredient[]>()
    for (const ing of catalogData ?? []) {
      if (pendingKeys.has(ing.id)) continue
      byCat.set(ing.category_id, [...(byCat.get(ing.category_id) ?? []), ing])
    }
    return [...byCat.entries()]
      .map(([id, ings]) => ({ category: categories.get(id) ?? FALLBACK, ings }))
      .sort((a, b) => a.category.sort_order - b.category.sort_order)
  }, [catalogData, categories, pendingKeys])

  if (list.isPending || items.isPending || categoriesPending) return <PageSkeleton variant="tiles" />
  if (list.error || items.error)
    return (
      <p role="alert" className="mt-8 text-center text-red-700">
        No se pudo cargar la lista: {(list.error ?? items.error)?.message}
      </p>
    )

  const colorOf = (it: ListItem) => (it.added_by && memberById.get(it.added_by)?.color) || UNKNOWN_COLOR
  const isNew = (it: ListItem) =>
    !!it.added_by && it.added_by !== me && Date.now() - new Date(it.created_at).getTime() < NEW_FOR_MS

  const readd = (it: ListItem) =>
    add.mutate({
      ingredientId: it.ingredient_id,
      customName: it.ingredient_id ? null : it.custom_name,
      quantity: it.quantity,
      unit: it.unit_code,
      preview: { name: itemName(it), icon: itemIcon(it), category_id: itemCategoryId(it) },
    })

  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-center gap-2">
        <Link to="/listas" className="-ml-2 rounded-full p-2 text-stone-600 hover:bg-stone-200" aria-label="Volver a las listas">
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="truncate text-2xl font-bold">
          {list.data.emoji} {list.data.name}
        </h1>
        <Avatars members={members} me={me} />
        {/* La lista principal no se borra: es la de los widgets y la que se crea con el hogar */}
        {!list.data.is_default && (
          <button
            type="button"
            onClick={() => confirm(`¿Borrar la lista «${list.data.name}»? Se borra para toda la familia.`) && remove.mutate()}
            disabled={remove.isPending}
            className={`${members.length ? '' : 'ml-auto'} rounded-full p-2 text-stone-400 transition hover:bg-red-50 hover:text-red-700 disabled:opacity-50`}
            aria-label="Borrar lista"
            title="Borrar lista"
          >
            <Trash2 className="size-5" />
          </button>
        )}
      </div>
      {remove.error && <p className="text-sm text-red-700">No se pudo borrar: {remove.error.message}</p>}

      {pending.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center text-stone-500 shadow-sm ring-1 ring-stone-200">
          <p className="text-4xl">🎉</p>
          <p className="mt-2 font-semibold text-stone-700">¡Todo comprado!</p>
          <p className="text-sm">Toca algo de abajo o busca en «Necesito…» para añadirlo.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <FlipGrid className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
            {pending.map((it) => (
              <ItemTile
                key={it.id}
                icon={itemIcon(it)}
                name={itemName(it)}
                quantity={it.quantity}
                unit={it.unit_code}
                note={it.note}
                color={colorOf(it)}
                badge={isNew(it) ? 'Nuevo' : null}
                variant="pending"
                flipKey={itemKey(it)}
                onTap={() => {
                  if (it.id.startsWith('tmp-')) return
                  tick()
                  toggle.mutate({ id: it.id, checked: true })
                }}
                onLongPress={() => !it.id.startsWith('tmp-') && setEditing(it)}
              />
            ))}
          </FlipGrid>
          {members.length > 1 && (
            <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-stone-500">
              {members.map((m) => (
                <span key={m.user_id} className="flex items-center gap-1">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: m.color }} aria-hidden />
                  {m.user_id === me ? 'Tú' : m.name}
                </span>
              ))}
            </p>
          )}
          <p className="text-center text-xs text-stone-500">Toca para marcar como comprado · mantén pulsado para editar</p>
        </div>
      )}

      {recent.length > 0 && (
        <Section id="recent" title="Utilizados recientemente" collapsed={collapsed.has('recent')} onToggle={toggleSection}>
          <FlipGrid className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
            {recent.map((it) => (
              <ItemTile key={it.id} flipKey={itemKey(it)} icon={itemIcon(it)} name={itemName(it)} color={UNKNOWN_COLOR} variant="recent" onTap={() => readd(it)} />
            ))}
          </FlipGrid>
        </Section>
      )}

      {catalogGroups.length > 0 && (
        <p className="-mb-2 text-xs text-stone-500">Toca una sección para ver sus productos, o busca en «Necesito…».</p>
      )}
      {catalogGroups.map(({ category, ings }) => (
        <Section
          key={category.id}
          id={`open:cat:${category.id}`}
          title={`${category.name} · ${ings.length}`}
          dot={category.color}
          collapsed={!collapsed.has(`open:cat:${category.id}`)}
          onToggle={toggleSection}
        >
          <FlipGrid className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
            {ings.map((ing) => (
              <ItemTile
                key={ing.id}
                flipKey={recentKeys.has(ing.id) ? `cat:${ing.id}` : ing.id}
                icon={ing.icon}
                name={ing.name}
                color={category.color}
                variant="recent"
                onTap={() =>
                  add.mutate({
                    ingredientId: ing.id,
                    preview: { name: ing.name, icon: ing.icon, category_id: ing.category_id, default_unit: ing.default_unit },
                  })
                }
              />
            ))}
          </FlipGrid>
        </Section>
      ))}

      {add.error && (
        <p role="alert" className="text-center text-sm text-red-700">
          No se pudo añadir: {add.error.message}
        </p>
      )}

      <div className="sticky bottom-0 -mx-4 flex items-center gap-2 bg-gradient-to-t from-stone-50 via-stone-50 to-stone-50/0 px-4 pb-2 pt-4 md:-mx-8 md:px-8 md:pb-4">
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex flex-1 items-center gap-2 rounded-2xl bg-white px-4 py-3 text-left text-stone-500 shadow-md ring-1 ring-stone-200"
        >
          <Search className="size-5" aria-hidden />
          Necesito…
        </button>
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg transition hover:bg-brand-800 active:scale-95"
          aria-label="Añadir artículo"
        >
          <Plus className="size-6" />
        </button>
      </div>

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
