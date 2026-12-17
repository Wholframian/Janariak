import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ChefHat, Clock, Copy, Gauge, Minus, Pencil, Plus, ShoppingCart, Trash2, Users, CalendarPlus } from 'lucide-react'
import { FullScreenSpinner } from '@/components/FullScreenSpinner'
import { useProfile } from '@/features/household/api'
import { fetchLists } from '@/features/lists/api'
import { formatQuantity } from '@/lib/units'
import { StepParams } from './StepParams'
import { MethodBadge } from './methods'
import {
  addRecipeToList,
  copyRecipe,
  deleteRecipe,
  DIFFICULTY_LABEL,
  fetchAvailability,
  fetchRecipe,
  formatMinutes,
  imageUrl,
  type AvailabilityStatus,
} from './api'

const STATUS: Record<AvailabilityStatus, { label: string; className: string }> = {
  pantry: { label: 'en casa', className: 'bg-brand-100 text-brand-800' },
  in_list: { label: 'en la lista', className: 'bg-sky-100 text-sky-800' },
  staple: { label: 'básico', className: 'bg-stone-100 text-stone-600' },
  missing: { label: 'falta', className: 'bg-amber-100 text-amber-800' },
}

export function RecipePage() {
  const { recipeId = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: profile } = useProfile()
  const householdId = profile?.default_household_id ?? undefined
  const recipe = useQuery({ queryKey: ['recipe', recipeId], queryFn: () => fetchRecipe(recipeId) })
  const lists = useQuery({ queryKey: ['lists'], queryFn: fetchLists })

  const [servingsChoice, setServings] = useState<number | null>(null)
  const servings = servingsChoice ?? recipe.data?.servings ?? 1
  const [includeOptional, setIncludeOptional] = useState(false)
  const [listChoice, setListChoice] = useState<string | null>(null)
  const listId = listChoice ?? lists.data?.[0]?.id ?? null
  const [confirmDelete, setConfirmDelete] = useState(false)

  const availability = useQuery({
    queryKey: ['availability', recipeId, householdId, servings],
    queryFn: () => fetchAvailability(recipeId, householdId!, servings),
    enabled: !!householdId && !!recipe.data,
    placeholderData: (prev) => prev,
  })
  const byRi = useMemo(() => new Map((availability.data ?? []).map((a) => [a.recipe_ingredient_id, a])), [availability.data])

  const toAdd = (availability.data ?? []).filter(
    (a) => (a.status === 'missing' || a.status === 'pantry') && (includeOptional || !a.is_optional),
  )
  const missing = toAdd.filter((a) => a.status === 'missing').length

  const add = useMutation({
    mutationFn: () => addRecipeToList(recipeId, listId!, servings, includeOptional),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['availability', recipeId] })
      qc.invalidateQueries({ queryKey: ['list-items', listId] })
      qc.invalidateQueries({ queryKey: ['lists'] })
    },
  })
  const copy = useMutation({
    mutationFn: () => copyRecipe(recipeId),
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ['recipes'] })
      navigate(`/recetas/${id}/editar`)
    },
  })
  const remove = useMutation({
    mutationFn: () => deleteRecipe(recipeId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recipes'] })
      navigate('/recetas', { replace: true })
    },
  })

  if (recipe.isPending) return <FullScreenSpinner />
  if (recipe.error)
    return (
      <p role="alert" className="mt-8 text-center text-red-700">
        No se pudo cargar la receta: {recipe.error.message}
      </p>
    )

  const r = recipe.data
  const img = imageUrl(r.image_path)
  const mine = !!profile && profile.id === r.owner_id
  const scale = servings / r.servings
  const listName = lists.data?.find((l) => l.id === listId)?.name ?? 'la lista'

  return (
    <article className="flex flex-col gap-5 pb-6">
      <div className="flex items-center gap-2">
        <Link to={r.method === 'cocina' ? '/recetas' : `/recetas?ver=${r.method}`} className="-ml-2 rounded-full p-2 text-stone-600 hover:bg-stone-200" aria-label="Volver a recetas">
          <ArrowLeft className="size-5" />
        </Link>
        <div className="ml-auto flex gap-1">
          {!mine && (
            <button
              type="button"
              onClick={() => copy.mutate()}
              disabled={copy.isPending}
              className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-200 disabled:opacity-60"
              title="Guarda una copia en tu hogar para cambiarla a tu gusto"
            >
              <Copy className="size-4" /> {copy.isPending ? 'Copiando…' : 'Guardar una copia'}
            </button>
          )}
          {mine && (
            <>
              <Link
                to={`/recetas/${r.id}/editar`}
                className="rounded-full p-2 text-stone-600 hover:bg-stone-200"
                aria-label="Editar receta"
                title="Editar"
              >
                <Pencil className="size-5" />
              </Link>
              <button
                type="button"
                onClick={() => (confirmDelete ? remove.mutate() : setConfirmDelete(true))}
                onBlur={() => setConfirmDelete(false)}
                className={`flex items-center gap-1 rounded-full p-2 ${confirmDelete ? 'bg-red-600 px-3 text-sm font-semibold text-white' : 'text-stone-600 hover:bg-stone-200'}`}
                aria-label="Borrar receta"
              >
                <Trash2 className="size-5" />
                {confirmDelete && '¿Borrar?'}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-6">
        {img ? (
          <img src={img} alt="" className="aspect-[16/10] w-full rounded-3xl object-cover md:w-72 md:shrink-0" />
        ) : (
          <div className="flex aspect-[16/9] w-full items-center justify-center rounded-3xl bg-gradient-to-br from-amber-50 to-brand-50 text-7xl md:aspect-square md:w-48 md:shrink-0" aria-hidden>
            {r.emoji ?? '🍲'}
          </div>
        )}
        <header className="flex flex-col gap-2">
          <MethodBadge method={r.method} />
          <h1 className="text-2xl font-bold leading-tight tracking-tight md:text-3xl">{r.title}</h1>
          {r.description && <p className="text-stone-600">{r.description}</p>}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-500">
            {r.prep_minutes ? <span>Preparación {formatMinutes(r.prep_minutes)}</span> : null}
            {r.cook_minutes ? (
              <span className="flex items-center gap-1">
                <Clock className="size-4" aria-hidden /> Cocción {formatMinutes(r.cook_minutes)}
              </span>
            ) : null}
            <span className="flex items-center gap-1">
              <Users className="size-4" aria-hidden /> {r.servings} rac.
            </span>
            {r.difficulty && (
              <span className="flex items-center gap-1">
                <Gauge className="size-4" aria-hidden /> {DIFFICULTY_LABEL[r.difficulty]}
              </span>
            )}
          </div>
          {r.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {r.tags.map((t) => (
                <span key={t} className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">
                  {t}
                </span>
              ))}
            </div>
          )}
        </header>
      </div>
      {copy.error && <p role="alert" className="text-sm text-red-700">No se pudo copiar: {copy.error.message}</p>}

      <div className="flex gap-2">
        {r.recipe_steps.length > 0 && (
          <Link
            to={`/recetas/${r.id}/cocinar?raciones=${servings}`}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-stone-900 py-3.5 text-lg font-semibold text-white shadow transition hover:bg-stone-800 active:scale-[0.99] md:flex-none md:px-8"
          >
            <ChefHat className="size-6" /> Cocinar paso a paso
          </Link>
        )}
        <Link
          to={`/comidas?${new URLSearchParams({ receta: r.id, titulo: r.title })}`}
          className="flex items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3.5 font-semibold text-stone-800 shadow-sm ring-1 ring-stone-200 transition hover:bg-stone-50 active:scale-[0.99]"
        >
          <CalendarPlus className="size-5" /> Al plan
        </Link>
      </div>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-6">
      <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200 lg:sticky lg:top-0">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Ingredientes</h2>
          <div className="flex items-center gap-2" aria-label="Raciones">
            <button
              type="button"
              onClick={() => setServings(Math.max(1, servings - 1))}
              className="rounded-full bg-stone-100 p-1.5 text-stone-700 disabled:opacity-40"
              disabled={servings <= 1}
              aria-label="Menos raciones"
            >
              <Minus className="size-4" />
            </button>
            <span className="min-w-16 text-center text-sm font-semibold">{servings} rac.</span>
            <button
              type="button"
              onClick={() => setServings(Math.min(50, servings + 1))}
              className="rounded-full bg-stone-100 p-1.5 text-stone-700"
              aria-label="Más raciones"
            >
              <Plus className="size-4" />
            </button>
          </div>
        </div>

        <ul className="flex flex-col divide-y divide-stone-100">
          {r.recipe_ingredients.map((ri) => {
            const a = byRi.get(ri.id)
            const qty = ri.quantity != null ? Math.round(ri.quantity * scale * 100) / 100 : null
            return (
              <li key={ri.id} className="flex items-center gap-3 py-2">
                <span className="w-8 text-center text-2xl" aria-hidden>
                  {ri.ingredient.icon ?? '•'}
                </span>
                <span className="flex flex-1 flex-col">
                  <span className="font-medium">
                    {ri.ingredient.name}
                    {ri.is_optional && <span className="ml-1 text-xs font-normal text-stone-400">(opcional)</span>}
                  </span>
                  <span className="text-sm text-stone-500">
                    {[qty != null ? `${formatQuantity(qty, ri.unit_code)} ${ri.unit_code ?? ''}`.trim() : 'al gusto', ri.preparation]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                {a && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS[a.status].className}`}>{STATUS[a.status].label}</span>}
              </li>
            )
          })}
        </ul>

        <div className="flex flex-col gap-2 border-t border-stone-100 pt-3">
          {(lists.data?.length ?? 0) > 1 && (
            <label className="flex items-center gap-2 text-sm text-stone-600">
              Lista
              <select
                value={listId ?? ''}
                onChange={(e) => setListChoice(e.target.value)}
                className="flex-1 rounded-lg border border-stone-300 bg-white px-2 py-1.5"
              >
                {lists.data!.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.emoji} {l.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {r.recipe_ingredients.some((ri) => ri.is_optional) && (
            <label className="flex items-center gap-2 text-sm text-stone-600">
              <input type="checkbox" checked={includeOptional} onChange={(e) => setIncludeOptional(e.target.checked)} />
              Incluir los opcionales
            </label>
          )}
          <button
            type="button"
            onClick={() => add.mutate()}
            disabled={!listId || add.isPending || toAdd.length === 0}
            className="flex items-center justify-center gap-2 rounded-xl bg-brand-700 py-3 font-semibold text-white shadow hover:bg-brand-800 disabled:bg-stone-300"
          >
            <ShoppingCart className="size-5" />
            {toAdd.length === 0
              ? 'Tienes todo lo necesario'
              : missing > 0
                ? `Añadir lo que falta (${missing}) a ${listName}`
                : `Completar cantidades en ${listName}`}
          </button>
          {add.isSuccess && (
            <p className="text-center text-sm text-brand-800" role="status">
              {add.data.length === 0 ? 'No hacía falta añadir nada.' : `Añadido${add.data.length > 1 ? 's' : ''} ${add.data.length} artículo${add.data.length > 1 ? 's' : ''}.`}{' '}
              {listId && (
                <Link to={`/listas/${listId}`} className="font-semibold underline">
                  Ver lista
                </Link>
              )}
            </p>
          )}
          {add.error && (
            <p role="alert" className="text-center text-sm text-red-700">
              {add.error.message}
            </p>
          )}
        </div>
      </section>

      {r.recipe_steps.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">Pasos</h2>
          <ol className="flex flex-col gap-3">
            {r.recipe_steps.map((s) => (
              <li key={s.id} className="flex gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-700 font-bold text-white">
                  {s.position}
                </span>
                <div className="flex min-w-0 flex-col gap-1.5">
                  {s.title && <span className="font-semibold">{s.title}</span>}
                  <p className="leading-relaxed">{s.instruction}</p>
                  <StepParams step={s} />
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
      </div>
      {remove.error && <p className="text-sm text-red-700">No se pudo borrar: {remove.error.message}</p>}
    </article>
  )
}
