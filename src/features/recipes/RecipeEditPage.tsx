import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowLeft, ArrowUp, Blend, CookingPot, ImagePlus, Plus, Search, X } from 'lucide-react'
import { FullScreenSpinner } from '@/components/FullScreenSpinner'
import { searchIngredients, useUnits } from '@/features/catalog/api'
import { useProfile } from '@/features/household/api'
import { parseTime } from './time'
import { fetchRecipe, imageUrl, saveRecipe, uploadRecipeImage, type Method, type Recipe, type RecipeDraft, type Visibility } from './api'

const EMPTY: RecipeDraft = {
  title: '',
  description: '',
  servings: 4,
  prep_minutes: null,
  cook_minutes: null,
  difficulty: null,
  visibility: 'household',
  method: 'cocina',
  emoji: '',
  image_path: null,
  source_url: '',
  tags: [],
  ingredients: [],
  steps: [],
}
const newStep = (): RecipeDraft['steps'][number] => ({
  instruction: '',
  seconds: null,
  temperature_c: null,
  speed: '',
  reverse_blade: false,
  technique: null,
})

const VISIBILITY: { value: Visibility; label: string }[] = [
  { value: 'household', label: 'Mi hogar' },
  { value: 'private', label: 'Solo yo' },
  { value: 'public', label: 'Todos' },
]

const toDraft = (r: Recipe): RecipeDraft => ({
  title: r.title,
  description: r.description ?? '',
  servings: r.servings,
  prep_minutes: r.prep_minutes,
  cook_minutes: r.cook_minutes,
  difficulty: r.difficulty,
  visibility: r.visibility,
  method: r.method,
  emoji: r.emoji ?? '',
  image_path: r.image_path,
  source_url: r.source_url ?? '',
  tags: r.tags,
  ingredients: r.recipe_ingredients.map((ri) => ({
    ingredient_id: ri.ingredient_id,
    name: ri.ingredient.name,
    icon: ri.ingredient.icon,
    quantity: ri.quantity,
    unit_code: ri.unit_code,
    preparation: ri.preparation ?? '',
    is_optional: ri.is_optional,
  })),
  steps: r.recipe_steps.length
    ? r.recipe_steps.map((s) => ({
        instruction: s.instruction,
        seconds: s.duration_seconds,
        temperature_c: s.temperature_c,
        speed: s.speed ?? '',
        reverse_blade: s.reverse_blade,
        technique: s.technique,
      }))
    : [newStep()],
})

const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')))
const move = <T,>(arr: T[], i: number, d: -1 | 1) => {
  const j = i + d
  if (j < 0 || j >= arr.length) return arr
  const next = [...arr]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

const METHODS: { value: Method; label: string; icon: typeof Blend }[] = [
  { value: 'cocina', label: 'Cocina', icon: CookingPot },
  { value: 'thermomix', label: 'Thermomix', icon: Blend },
]

const showTime = (s: number | null) => (s == null ? '' : s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s / 60))

function TimeInput({ seconds, onChange, label }: { seconds: number | null; onChange: (v: number | null) => void; label: string }) {
  const [text, setText] = useState(showTime(seconds))
  return (
    <input
      placeholder="Min (o 0:30)"
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        const v = parseTime(e.target.value)
        if (v != null || !e.target.value.trim()) onChange(v)
      }}
      onBlur={() => setText(showTime(seconds))}
      className={`${input} min-w-0`}
      aria-label={label}
    />
  )
}

const input = 'w-full rounded-lg border border-stone-300 bg-white px-3 py-2 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100'

export function RecipeEditPage() {
  const { recipeId } = useParams()
  const editing = !!recipeId
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: profile } = useProfile()
  const { data: units = [] } = useUnits()
  const existing = useQuery({ queryKey: ['recipe', recipeId], queryFn: () => fetchRecipe(recipeId!), enabled: editing })

  const [params] = useSearchParams()
  const [draft, setDraft] = useState<RecipeDraft>(() => ({
    ...EMPTY,
    method: params.get('metodo') === 'thermomix' ? 'thermomix' : 'cocina',
    steps: [newStep()],
  }))
  const [loaded, setLoaded] = useState(!editing)
  useEffect(() => {
    if (existing.data && !loaded) {
      setDraft(toDraft(existing.data))
      setLoaded(true)
    }
  }, [existing.data, loaded])

  const set = (patch: Partial<RecipeDraft>) => setDraft((d) => ({ ...d, ...patch }))
  const setStep = (i: number, patch: Partial<RecipeDraft['steps'][number]>) =>
    setDraft((d) => ({ ...d, steps: d.steps.map((x, k) => (k === i ? { ...x, ...patch } : x)) }))

  // Buscador de ingredientes
  const [q, setQ] = useState('')
  const hits = useQuery({
    queryKey: ['ingredient-search', profile?.default_household_id, q],
    queryFn: () => searchIngredients(q, profile!.default_household_id!),
    enabled: q.trim().length >= 2 && !!profile?.default_household_id,
    staleTime: 60_000,
  })

  const upload = useMutation({ mutationFn: uploadRecipeImage, onSuccess: (path) => set({ image_path: path }) })
  const save = useMutation({
    mutationFn: () => saveRecipe(recipeId ?? null, draft),
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ['recipes'] })
      qc.invalidateQueries({ queryKey: ['recipe', id] })
      qc.invalidateQueries({ queryKey: ['availability', id] })
      navigate(`/recetas/${id}`, { replace: true })
    },
  })

  if (editing && (existing.isPending || !loaded)) return <FullScreenSpinner />
  if (existing.error) return <p className="mt-8 text-center text-red-700">{existing.error.message}</p>

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate()
  }
  const img = imageUrl(draft.image_path)

  return (
    <form onSubmit={onSubmit} className="mx-auto flex w-full max-w-3xl flex-col gap-5 pb-8">
      <div className="flex items-center gap-2">
        <Link
          to={editing ? `/recetas/${recipeId}` : '/recetas'}
          className="-ml-2 rounded-full p-2 text-stone-600 hover:bg-stone-200"
          aria-label="Cancelar"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="text-xl font-bold">{editing ? 'Editar receta' : 'Nueva receta'}</h1>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-stone-600">Tipo</span>
        <div className="grid grid-cols-2 gap-2">
          {METHODS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={draft.method === value}
              onClick={() => set({ method: value })}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold ${draft.method === value ? 'bg-brand-700 text-white' : 'bg-white text-stone-600 ring-1 ring-stone-300'}`}
            >
              <Icon className="size-4" aria-hidden /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[4.5rem_1fr] gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-stone-600">Icono</span>
          <input value={draft.emoji} onChange={(e) => set({ emoji: [...e.target.value].slice(-2).join('') })} className={`${input} text-center text-xl`} placeholder="🍲" aria-label="Emoji de la receta" />
        </label>
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-semibold text-stone-600">Título</span>
          <input required value={draft.title} onChange={(e) => set({ title: e.target.value })} className={input} placeholder="Ej.: Tortilla de patatas" />
        </label>
      </div>

      <label className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-stone-600">Descripción</span>
        <textarea value={draft.description} onChange={(e) => set({ description: e.target.value })} className={input} rows={2} />
      </label>

      <div className="grid grid-cols-3 gap-2">
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-semibold text-stone-600">Raciones</span>
          <input type="number" min={1} max={50} required value={draft.servings} onChange={(e) => set({ servings: Number(e.target.value) || 1 })} className={input} />
        </label>
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-semibold text-stone-600">Prep. (min)</span>
          <input type="number" min={0} inputMode="numeric" value={draft.prep_minutes ?? ''} onChange={(e) => set({ prep_minutes: num(e.target.value) })} className={input} />
        </label>
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-semibold text-stone-600">Cocción (min)</span>
          <input type="number" min={0} inputMode="numeric" value={draft.cook_minutes ?? ''} onChange={(e) => set({ cook_minutes: num(e.target.value) })} className={input} />
        </label>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-stone-600">Quién la ve</span>
        <div className="grid grid-cols-3 gap-2">
          {VISIBILITY.map((v) => (
            <button
              key={v.value}
              type="button"
              onClick={() => set({ visibility: v.value })}
              className={`rounded-lg py-2 text-sm font-semibold ${draft.visibility === v.value ? 'bg-brand-700 text-white' : 'bg-white text-stone-600 ring-1 ring-stone-300'}`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-stone-600">Foto</span>
        {img && (
          <div className="relative">
            <img src={img} alt="" className="aspect-[16/10] w-full rounded-xl object-cover" />
            <button type="button" onClick={() => set({ image_path: null })} className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white" aria-label="Quitar foto">
              <X className="size-4" />
            </button>
          </div>
        )}
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 py-3 text-sm text-stone-600">
          <ImagePlus className="size-5" />
          {upload.isPending ? 'Subiendo…' : img ? 'Cambiar foto' : 'Añadir foto'}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload.mutate(e.target.files[0])} />
        </label>
        {upload.error && <p className="text-sm text-red-700">No se pudo subir la foto: {upload.error.message}</p>}
      </div>

      {/* Ingredientes */}
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">Ingredientes</h2>
        <p className="-mt-1 text-xs text-stone-500">Cantidades para {draft.servings} raciones. Deja la cantidad vacía para «al gusto».</p>
        {draft.ingredients.map((ing, i) => (
          <div key={`${ing.ingredient_id}-${i}`} className="flex flex-col gap-2 rounded-xl bg-white p-3 shadow-sm ring-1 ring-stone-200">
            <div className="flex items-center gap-2">
              <span className="text-xl" aria-hidden>{ing.icon ?? '•'}</span>
              <span className="flex-1 font-medium">{ing.name}</span>
              <button type="button" onClick={() => set({ ingredients: move(draft.ingredients, i, -1) })} className="p-1 text-stone-400" aria-label="Subir"><ArrowUp className="size-4" /></button>
              <button type="button" onClick={() => set({ ingredients: move(draft.ingredients, i, 1) })} className="p-1 text-stone-400" aria-label="Bajar"><ArrowDown className="size-4" /></button>
              <button type="button" onClick={() => set({ ingredients: draft.ingredients.filter((_, k) => k !== i) })} className="p-1 text-stone-400" aria-label={`Quitar ${ing.name}`}><X className="size-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                inputMode="decimal"
                placeholder="Cantidad"
                value={ing.quantity ?? ''}
                onChange={(e) => {
                  const v = num(e.target.value)
                  set({ ingredients: draft.ingredients.map((x, k) => (k === i ? { ...x, quantity: v != null && v > 0 ? v : null } : x)) })
                }}
                className={`${input} min-w-0`}
                aria-label={`Cantidad de ${ing.name}`}
              />
              <select
                value={ing.unit_code ?? ''}
                onChange={(e) => set({ ingredients: draft.ingredients.map((x, k) => (k === i ? { ...x, unit_code: e.target.value || null } : x)) })}
                className={`${input} min-w-0`}
                aria-label={`Unidad de ${ing.name}`}
              >
                <option value="">—</option>
                {units.map((u) => (
                  <option key={u.code} value={u.code}>{u.name}</option>
                ))}
              </select>
            </div>
            <input
              placeholder="Preparación (picado, en dados…)"
              value={ing.preparation}
              onChange={(e) => set({ ingredients: draft.ingredients.map((x, k) => (k === i ? { ...x, preparation: e.target.value } : x)) })}
              className={input}
            />
            <label className="flex items-center gap-2 text-sm text-stone-600">
              <input type="checkbox" checked={ing.is_optional} onChange={(e) => set({ ingredients: draft.ingredients.map((x, k) => (k === i ? { ...x, is_optional: e.target.checked } : x)) })} />
              Opcional
            </label>
          </div>
        ))}

        <div className="relative">
          <label className="flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-100">
            <Search className="size-5 text-stone-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Añadir ingrediente…" className="w-full bg-transparent py-2.5 outline-none" aria-label="Buscar ingrediente" />
          </label>
          {q.trim().length >= 2 && (
            <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-y-auto rounded-xl bg-white shadow-lg ring-1 ring-stone-200">
              {(hits.data ?? []).map((h) => (
                <li key={h.id}>
                  <button
                    type="button"
                    onClick={() => {
                      set({
                        ingredients: [
                          ...draft.ingredients,
                          { ingredient_id: h.id, name: h.name, icon: h.icon, quantity: null, unit_code: h.default_unit, preparation: '', is_optional: false },
                        ],
                      })
                      setQ('')
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-stone-50"
                  >
                    <span aria-hidden>{h.icon ?? '•'}</span> {h.name}
                  </button>
                </li>
              ))}
              {hits.data?.length === 0 && <li className="px-3 py-2 text-sm text-stone-500">No está en el catálogo.</li>}
            </ul>
          )}
        </div>
      </section>

      {/* Pasos */}
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">Pasos</h2>
        {draft.steps.map((s, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-xl bg-white p-3 shadow-sm ring-1 ring-stone-200">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white">{i + 1}</span>
              <span className="flex-1" />
              <button type="button" onClick={() => set({ steps: move(draft.steps, i, -1) })} className="p-1 text-stone-400" aria-label="Subir paso"><ArrowUp className="size-4" /></button>
              <button type="button" onClick={() => set({ steps: move(draft.steps, i, 1) })} className="p-1 text-stone-400" aria-label="Bajar paso"><ArrowDown className="size-4" /></button>
              <button type="button" onClick={() => set({ steps: draft.steps.filter((_, k) => k !== i) })} className="p-1 text-stone-400" aria-label={`Quitar paso ${i + 1}`}><X className="size-4" /></button>
            </div>
            <textarea
              value={s.instruction}
              onChange={(e) => set({ steps: draft.steps.map((x, k) => (k === i ? { ...x, instruction: e.target.value } : x)) })}
              rows={3}
              className={input}
              placeholder="Qué hay que hacer en este paso"
              aria-label={`Paso ${i + 1}`}
            />
            <div className={`grid gap-2 ${draft.method === 'thermomix' ? 'grid-cols-3' : 'grid-cols-2'}`}>
              <TimeInput seconds={s.seconds} onChange={(v) => setStep(i, { seconds: v })} label={`Tiempo del paso ${i + 1}`} />
              <input
                inputMode="numeric"
                placeholder={s.technique === 'varoma' ? 'Varoma' : 'Temp. °C'}
                disabled={s.technique === 'varoma'}
                value={s.technique === 'varoma' ? '' : (s.temperature_c ?? '')}
                onChange={(e) => setStep(i, { temperature_c: num(e.target.value) })}
                className={`${input} min-w-0 disabled:bg-stone-100`}
                aria-label={`Temperatura del paso ${i + 1}`}
              />
              {draft.method === 'thermomix' && (
                <input placeholder="Velocidad" value={s.speed} onChange={(e) => setStep(i, { speed: e.target.value })} className={`${input} min-w-0`} aria-label={`Velocidad del paso ${i + 1}`} />
              )}
            </div>
            {draft.method === 'thermomix' && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={s.reverse_blade} onChange={(e) => setStep(i, { reverse_blade: e.target.checked })} /> Giro inverso
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={s.technique === 'varoma'} onChange={(e) => setStep(i, { technique: e.target.checked ? 'varoma' : null })} /> Varoma
                </label>
              </div>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => set({ steps: [...draft.steps, newStep()] })}
          className="flex items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-300 py-2.5 text-sm font-semibold text-stone-600"
        >
          <Plus className="size-4" /> Añadir paso
        </button>
      </section>

      {save.error && <p role="alert" className="text-sm text-red-700">No se pudo guardar: {save.error.message}</p>}
      <button type="submit" disabled={save.isPending || upload.isPending} className="sticky bottom-2 rounded-xl bg-brand-700 py-3 font-semibold text-white shadow-lg hover:bg-brand-800 disabled:opacity-60">
        {save.isPending ? 'Guardando…' : 'Guardar receta'}
      </button>
    </form>
  )
}
