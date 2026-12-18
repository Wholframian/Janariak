import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChefHat, ChevronLeft, ChevronRight, Plus, Search, ShoppingCart, Trash2, X } from 'lucide-react'
import { BottomSheet } from '@/components/BottomSheet'
import { PageSkeleton } from '@/components/Skeleton'
import { normalize } from '@/lib/search'
import { useProfile } from '@/features/household/api'
import { fetchRecipes, type RecipeSummary } from '@/features/recipes/api'
import { fetchLists } from '@/features/lists/api'
import { addDays, toDay, weekDays, type Day } from '@/features/chores/recurrence'
import { addPlanToList, SLOTS, useAddMeal, useMealPlan, useMealPlanRealtime, useRemoveMeal, type MealEntry, type Slot } from './api'

const dayName = (d: Day, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', opts).format(new Date(`${d}T12:00`))
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function MealPlanPage() {
  const profile = useProfile()
  const hid = profile.data?.default_household_id ?? undefined
  const today = toDay(new Date())
  const [params, setParams] = useSearchParams()
  const [anchor, setAnchor] = useState<Day>(today)
  const [slide, setSlide] = useState('')
  const touch = useRef<{ x: number; y: number } | null>(null)
  const goWeek = (to: Day) => {
    if (to === anchor || weekDays(to)[0] === weekDays(anchor)[0]) return setAnchor(to)
    setSlide(to > anchor ? 'month-next' : 'month-prev')
    setAnchor(to)
  }
  const week = weekDays(anchor)
  const plan = useMealPlan(hid, week[0], week[6])
  // Semanas de al lado ya cargadas: al cambiar de semana aparecen sin esperar
  useMealPlan(hid, addDays(week[0], -7), addDays(week[6], -7))
  useMealPlan(hid, addDays(week[0], 7), addDays(week[6], 7))
  useMealPlanRealtime(hid)
  const add = useAddMeal(hid)
  const remove = useRemoveMeal(hid)
  const [picking, setPicking] = useState<{ day: Day; slot: Slot } | null>(null)
  const [open, setOpen] = useState<MealEntry | null>(null)
  const [toList, setToList] = useState(false)
  const navigate = useNavigate()
  const todayRef = useRef<HTMLLIElement>(null)
  const loaded = !plan.isPending
  // En el móvil, empezar con el día de hoy a la vista
  useEffect(() => {
    if (loaded && window.matchMedia('(max-width: 767px)').matches) todayRef.current?.scrollIntoView({ block: 'start' })
  }, [loaded])

  // Desde una receta: «Añadir al plan» trae la receta elegida en la dirección
  const pending = params.get('receta') ? { id: params.get('receta')!, title: params.get('titulo') ?? 'Receta' } : null
  const clearPending = () => setParams({}, { replace: true })

  if (profile.isPending || plan.isPending) return <PageSkeleton variant="list" />

  const entries = plan.data ?? []
  const at = (d: Day, s: Slot) => entries.filter((e) => e.day === d && e.slot === s)
  const withRecipe = entries.filter((e) => e.recipe_id).length

  function onAdd(day: Day, slot: Slot) {
    if (pending) {
      add.mutate({ day, slot, title: pending.title, recipe_id: pending.id })
      clearPending()
    } else setPicking({ day, slot })
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Plan de comidas</h1>
        <button
          type="button"
          disabled={!withRecipe}
          onClick={() => setToList(true)}
          className="flex items-center gap-1.5 rounded-full bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition active:scale-95 disabled:opacity-50"
        >
          <ShoppingCart className="size-4" /> A la lista
        </button>
      </div>

      {pending && (
        <div className="flex items-center gap-2 rounded-2xl bg-brand-50 p-3 text-sm text-brand-900 ring-1 ring-brand-100">
          <span className="flex-1">
            Toca <Plus className="inline size-4" /> en el día que quieras para poner <b>{pending.title}</b>.
          </span>
          <button type="button" onClick={clearPending} className="rounded-full p-1 hover:bg-brand-100" aria-label="Cancelar">
            <X className="size-4" />
          </button>
        </div>
      )}

      <div className="flex items-center justify-between rounded-2xl bg-white px-2 py-1.5 shadow-sm ring-1 ring-stone-200">
        <button type="button" onClick={() => goWeek(addDays(anchor, -7))} className="rounded-full p-2 text-stone-500 hover:bg-stone-100" aria-label="Semana anterior">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" onClick={() => goWeek(today)} className="text-sm font-semibold">
          {dayName(week[0], { day: 'numeric', month: 'short' })} – {dayName(week[6], { day: 'numeric', month: 'short' })}
          {!week.includes(today) && <span className="ml-2 text-brand-700">Ir a hoy</span>}
        </button>
        <button type="button" onClick={() => goWeek(addDays(anchor, 7))} className="rounded-full p-2 text-stone-500 hover:bg-stone-100" aria-label="Semana siguiente">
          <ChevronRight className="size-5" />
        </button>
      </div>

      {/* Deslizar a los lados cambia de semana */}
      <ul
        key={week[0]}
        className={`grid gap-2 md:grid-cols-2 xl:grid-cols-7 ${slide || 'stagger'}`}
        onTouchStart={(ev) => (touch.current = { x: ev.touches[0].clientX, y: ev.touches[0].clientY })}
        onTouchEnd={(ev) => {
          const t = touch.current
          touch.current = null
          if (!t) return
          const dx = ev.changedTouches[0].clientX - t.x
          const dy = ev.changedTouches[0].clientY - t.y
          if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) goWeek(addDays(anchor, dx < 0 ? 7 : -7))
        }}
      >
        {week.map((d) => (
          <li key={d} ref={d === today ? todayRef : undefined} className={`scroll-mt-2 rounded-2xl bg-white p-3 shadow-sm ring-1 ${d === today ? 'ring-2 ring-brand-500' : 'ring-stone-200'} ${d < today ? 'opacity-70' : ''}`}>
            <p className="mb-2 text-sm font-bold">
              {capital(dayName(d, { weekday: 'long' }))} <span className="font-normal text-stone-500">{Number(d.slice(8))}</span>
              {d === today && <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-xs text-brand-800">Hoy</span>}
            </p>
            <div className="grid grid-cols-2 gap-2 xl:grid-cols-1">
              {SLOTS.map((s) => (
                <div key={s.key} className="flex min-w-0 flex-col gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">{s.label}</span>
                  {at(d, s.key).map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => setOpen(e)}
                      className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-2 py-1.5 text-left text-sm font-medium ring-1 ring-amber-200 transition active:scale-95"
                    >
                      <span>{e.recipe?.emoji ?? (e.recipe_id ? '🍽️' : '📝')}</span>
                      <span className="line-clamp-2 min-w-0 flex-1">{e.title}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onAdd(d, s.key)}
                    className={`flex items-center justify-center rounded-xl border border-dashed py-1.5 transition active:scale-95 ${
                      pending ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-stone-300 text-stone-400 hover:bg-stone-50'
                    }`}
                    aria-label={`Añadir ${s.label.toLowerCase()} del ${d}`}
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>

      {picking && hid && (
        <RecipePicker
          title={`${SLOTS.find((s) => s.key === picking.slot)?.label} · ${capital(dayName(picking.day, { weekday: 'long', day: 'numeric' }))}`}
          onClose={() => setPicking(null)}
          onPick={(title, recipe_id) => {
            add.mutate({ ...picking, title, recipe_id })
            setPicking(null)
          }}
        />
      )}

      <BottomSheet open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ''}>
        {open && (
          <div className="flex flex-col gap-2 pb-2">
            {open.recipe_id && (
              <>
                <Link to={`/recetas/${open.recipe_id}`} className="flex items-center gap-3 rounded-xl p-3 font-medium ring-1 ring-stone-200 hover:bg-stone-50">
                  📖 Ver receta
                </Link>
                <button
                  type="button"
                  onClick={() => navigate(`/recetas/${open.recipe_id}/cocinar`)}
                  className="flex items-center gap-3 rounded-xl p-3 text-left font-medium ring-1 ring-stone-200 hover:bg-stone-50"
                >
                  <ChefHat className="size-5" /> Empezar a cocinar
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                remove.mutate(open.id)
                setOpen(null)
              }}
              className="flex items-center gap-3 rounded-xl p-3 text-left font-medium text-red-700 ring-1 ring-red-100 hover:bg-red-50"
            >
              <Trash2 className="size-5" /> Quitar del plan
            </button>
          </div>
        )}
      </BottomSheet>

      {toList && <ToListSheet from={week[0]} to={week[6]} count={withRecipe} onClose={() => setToList(false)} />}
    </section>
  )
}

function RecipePicker({ title, onClose, onPick }: { title: string; onClose: () => void; onPick: (title: string, recipeId: string | null) => void }) {
  const recipes = useQuery({ queryKey: ['recipes'], queryFn: fetchRecipes, staleTime: 5 * 60_000 })
  const [q, setQ] = useState('')
  const indexed = useMemo(() => (recipes.data ?? []).map((r) => ({ r, t: normalize(`${r.title} ${r.tags.join(' ')}`) })), [recipes.data])
  const terms = normalize(q).split(' ').filter(Boolean)
  const results: RecipeSummary[] = (terms.length ? indexed.filter((x) => terms.every((t) => x.t.includes(t))) : indexed).slice(0, 40).map((x) => x.r)

  return (
    <BottomSheet open onClose={onClose} title={title} tall>
      <label className="mb-2 flex items-center gap-2 rounded-xl bg-stone-100 px-3">
        <Search className="size-5 text-stone-400" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Busca una receta o escribe lo que sea"
          className="min-w-0 flex-1 bg-transparent py-3 outline-none"
        />
      </label>
      {q.trim() && (
        <button
          type="button"
          onClick={() => onPick(q.trim(), null)}
          className="mb-2 flex items-center gap-3 rounded-xl bg-amber-50 p-3 text-left font-medium ring-1 ring-amber-200"
        >
          📝 Poner «{q.trim()}»
        </button>
      )}
      {recipes.isPending && <p className="p-3 text-sm text-stone-500">Cargando recetas…</p>}
      <ul className="flex flex-col pb-2">
        {results.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => onPick(r.title, r.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-stone-50">
              <span className="text-2xl">{r.emoji ?? '🍽️'}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{r.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </BottomSheet>
  )
}

function ToListSheet({ from, to, count, onClose }: { from: Day; to: Day; count: number; onClose: () => void }) {
  const lists = useQuery({ queryKey: ['lists'], queryFn: fetchLists })
  const qc = useQueryClient()
  const navigate = useNavigate()
  const send = useMutation({
    mutationFn: (listId: string) => addPlanToList(listId, from, to),
    onSuccess: (_n, listId) => {
      qc.invalidateQueries({ queryKey: ['lists'] })
      qc.invalidateQueries({ queryKey: ['meal-plan'] })
      navigate(`/listas/${listId}`)
    },
  })
  return (
    <BottomSheet open onClose={onClose} title="Añadir lo que falta a la lista">
      <p className="mb-3 text-sm text-stone-600">
        Se añaden los ingredientes de {count} receta{count === 1 ? '' : 's'} de esta semana, descontando lo que ya hay en la despensa.
      </p>
      <ul className="flex flex-col gap-2 pb-2">
        {lists.data?.map((l) => (
          <li key={l.id}>
            <button
              type="button"
              disabled={send.isPending}
              onClick={() => send.mutate(l.id)}
              className="flex w-full items-center gap-3 rounded-xl p-3 text-left font-medium ring-1 ring-stone-200 hover:bg-stone-50 disabled:opacity-50"
            >
              <span className="text-xl">{l.emoji ?? '📝'}</span> {l.name}
            </button>
          </li>
        ))}
      </ul>
      {send.error && <p className="pb-2 text-sm text-red-700">No se pudo añadir: {send.error.message}</p>}
    </BottomSheet>
  )
}
