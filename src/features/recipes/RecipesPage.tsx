import { useDeferredValue, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ComidasNav } from '@/components/ComidasNav'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Blend, Plus, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { BottomSheet } from '@/components/BottomSheet'
import { useProfile } from '@/features/household/api'
import { DIFFICULTY_LABEL, fetchRecipes, isMethod, METHOD_ICON, METHOD_LABEL, METHODS, totalMinutes, type Difficulty, type Method, type RecipeSummary } from './api'
import { RecipeCard, RecipeCardSkeleton } from './RecipeCard'
import { SuggestionsView } from './SuggestionsView'

type Tab = Method | 'sugerencias'
const TABS: { key: Tab; label: string; icon: typeof Blend }[] = [
  ...METHODS.map((m) => ({ key: m, label: METHOD_LABEL[m], icon: METHOD_ICON[m] })),
  { key: 'sugerencias', label: '¿Qué cocino?', icon: Sparkles },
]
const MINE = 'mias'
const QUICK = 'rapidas'
const TIMES = [
  { key: '', label: 'Cualquiera', test: () => true },
  { key: '20', label: 'Hasta 20 min', test: (m: number) => m > 0 && m <= 20 },
  { key: '30', label: 'Hasta 30 min', test: (m: number) => m > 0 && m <= 30 },
  { key: '60', label: 'Hasta 1 h', test: (m: number) => m > 0 && m <= 60 },
  { key: 'mas', label: 'Más de 1 h', test: (m: number) => m > 60 },
] as const
const SORTS = [
  { key: '', label: 'A–Z' },
  { key: 'rapidas', label: 'Más rápidas' },
  { key: 'faciles', label: 'Más fáciles' },
] as const
const DIFF_ORDER: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 }
const DIFFS: Difficulty[] = ['easy', 'medium', 'hard']
const DIFF_TONE: Record<Difficulty, string> = {
  easy: 'bg-emerald-600 text-white ring-emerald-600',
  medium: 'bg-amber-500 text-white ring-amber-500',
  hard: 'bg-rose-600 text-white ring-rose-600',
}
// Etiquetas que indican la cocina de origen: van en el panel de filtros, no en los chips
const CUISINES: Record<string, string> = {
  India: '🇮🇳', Tailandia: '🇹🇭', China: '🇨🇳', Japón: '🇯🇵', Corea: '🇰🇷', Vietnam: '🇻🇳', Indonesia: '🇮🇩',
  España: '🇪🇸', 'País Vasco': '⛰️', Malasia: '🇲🇾', Filipinas: '🇵🇭', México: '🇲🇽', Perú: '🇵🇪', Venezuela: '🇻🇪', Argentina: '🇦🇷',
  'Estados Unidos': '🇺🇸', Hawái: '🌺', Italia: '🇮🇹', Francia: '🇫🇷', Grecia: '🇬🇷', Hungría: '🇭🇺', Suecia: '🇸🇪',
  'Reino Unido': '🇬🇧', Turquía: '🇹🇷', Marruecos: '🇲🇦', 'Oriente Medio': '🧆',
}
// Chips con emoji, en este orden; el resto de etiquetas va detrás por número de recetas
const TAG_EMOJI: Record<string, string> = {
  Vegetariana: '🌱', Carne: '🥩', Pescado: '🐟', Pasta: '🍝', Arroces: '🍚', Legumbres: '🫘', Cuchara: '🍲',
  Cremas: '🥣', Sopas: '🍜', Ensaladas: '🥗', Verduras: '🥦', Huevos: '🍳', Tapas: '🍢', Entrantes: '🫒',
  Principales: '🍽️', Postres: '🍰', Repostería: '🧁', Desayunos: '🥐', Panes: '🥖', Salsas: '🫙', Niños: '🧒',
  Saludable: '💚', Horno: '🔥', Varoma: '♨️', Verano: '☀️', 'Sopas frías': '🧊', Bebidas: '🥤', Guarniciones: '🥔',
  Básicos: '📌', 'Sin horno': '❄️', 'Sin azúcar': '🚫', Picante: '🌶️',
}
const TAG_ORDER = Object.keys(TAG_EMOJI)
const isCuisine = (t: string) => t in CUISINES
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const isQuick = (r: RecipeSummary) => r.tags.includes('Rápidas') || (totalMinutes(r) > 0 && totalMinutes(r) <= 30)

/** Texto normalizado donde buscar: título, etiquetas, descripción e ingredientes. */
function haystack(r: RecipeSummary) {
  const ings = (r.recipe_ingredients ?? []).map((x) => x.ingredient?.name ?? '').join(' ')
  return norm(`${r.title} ${r.tags.join(' ')} ${r.description ?? ''} ${ings}`)
}

export function RecipesPage() {
  const [params, setParams] = useSearchParams()
  const ver = params.get('ver')
  const tab: Tab = ver === 'sugerencias' || isMethod(ver) ? ver : 'cocina'
  // Los filtros viven en la dirección: al volver de una receta siguen puestos
  const q = params.get('q') ?? ''
  const chip = params.get('cat')
  const cuisine = params.get('cocina') ?? ''
  const diff = (params.get('dif') as Difficulty | null) ?? null
  const time = params.get('t') ?? ''
  const sort = params.get('orden') ?? ''
  const set = (patch: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(patch)) {
          if (v) next.set(k, v)
          else next.delete(k)
        }
        return next
      },
      { replace: true },
    )

  const [sheet, setSheet] = useState(false)
  const deferredQ = useDeferredValue(q)
  const { data: profile } = useProfile()
  const navigate = useNavigate()
  const recipes = useQuery({ queryKey: ['recipes'], queryFn: fetchRecipes, staleTime: 5 * 60_000 })

  const indexed = useMemo(() => (recipes.data ?? []).map((r) => ({ r, text: haystack(r) })), [recipes.data])
  const ofMethod = useMemo(() => indexed.filter((x) => x.r.method === tab), [indexed, tab])

  const chips = useMemo(() => {
    const count = new Map<string, number>()
    for (const { r } of ofMethod) for (const t of r.tags) if (!isCuisine(t) && t !== 'Rápidas') count.set(t, (count.get(t) ?? 0) + 1)
    const rank = (t: string) => (TAG_ORDER.includes(t) ? TAG_ORDER.indexOf(t) : 999)
    return [...count.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || b[1] - a[1] || a[0].localeCompare(b[0], 'es')).map(([t]) => t)
  }, [ofMethod])
  const cuisines = useMemo(() => {
    const count = new Map<string, number>()
    for (const { r } of ofMethod) for (const t of r.tags) if (isCuisine(t)) count.set(t, (count.get(t) ?? 0) + 1)
    return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
  }, [ofMethod])
  const hasMine = ofMethod.some(({ r }) => r.owner_id === profile?.id)

  const terms = useMemo(() => norm(deferredQ.trim()).split(/\s+/).filter(Boolean), [deferredQ])
  const matchesQuery = (text: string) => terms.every((w) => text.includes(w))
  const passFilters = ({ r, text }: { r: RecipeSummary; text: string }) =>
    (chip === MINE ? r.owner_id === profile?.id : chip === QUICK ? isQuick(r) : !chip || r.tags.includes(chip)) &&
    (!diff || r.difficulty === diff) &&
    (!cuisine || r.tags.includes(cuisine)) &&
    (TIMES.find((t) => t.key === time) ?? TIMES[0]).test(totalMinutes(r)) &&
    matchesQuery(text)

  const shown = useMemo(
    () =>
      ofMethod
        .filter(passFilters)
        .map((x) => x.r)
        .sort((a, b) => {
          if (sort === 'rapidas') return (totalMinutes(a) || 999) - (totalMinutes(b) || 999) || a.title.localeCompare(b.title, 'es')
          if (sort === 'faciles')
            return DIFF_ORDER[a.difficulty ?? 'medium'] - DIFF_ORDER[b.difficulty ?? 'medium'] || totalMinutes(a) - totalMinutes(b)
          return Number(b.owner_id === profile?.id) - Number(a.owner_id === profile?.id) || a.title.localeCompare(b.title, 'es')
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ofMethod, chip, diff, cuisine, time, sort, terms, profile?.id],
  )
  // Al buscar, avisa de lo que hay en las otras pestañas
  const others = useMemo(
    () =>
      terms.length
        ? METHODS.filter((m) => m !== tab)
            .map((m) => ({ m, n: indexed.filter((x) => x.r.method === m && matchesQuery(x.text)).length }))
            .filter((x) => x.n > 0)
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [indexed, tab, terms],
  )

  const panelCount = Number(!!diff) + Number(!!cuisine) + Number(!!time)
  const filtered = !!(chip || panelCount || q)
  const clearAll = () => set({ q: null, cat: null, cocina: null, dif: null, t: null })
  const selectTab = (key: Tab) => set({ ver: key === 'cocina' ? null : key, cat: null, cocina: null })

  const pill = (active: boolean) =>
    `shrink-0 rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition active:scale-95 ${
      active ? 'bg-stone-900 text-white ring-stone-900' : 'bg-white text-stone-700 ring-stone-200 hover:bg-stone-100'
    }`
  const activePills = [
    diff && { label: DIFFICULTY_LABEL[diff], clear: () => set({ dif: null }) },
    cuisine && { label: `${CUISINES[cuisine]} ${cuisine}`, clear: () => set({ cocina: null }) },
    time && { label: TIMES.find((t) => t.key === time)?.label ?? time, clear: () => set({ t: null }) },
  ].filter(Boolean) as { label: string; clear: () => void }[]

  return (
    <section className="flex flex-col gap-4">
      <ComidasNav />
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Recetas</h1>
        <button
          type="button"
          onClick={() => navigate(`/recetas/nueva${isMethod(tab) && tab !== 'cocina' ? `?metodo=${tab}` : ''}`)}
          className="flex items-center gap-1 rounded-full bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800 active:scale-95"
        >
          <Plus className="size-4" /> Nueva
        </button>
      </div>

      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
      <div className="flex min-w-max gap-1 rounded-2xl bg-stone-200/70 p-1 text-sm font-semibold md:min-w-0 md:max-w-3xl" role="tablist" aria-label="Tipo de receta">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => selectTab(key)}
            className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 transition ${
              tab === key ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <span>{label}</span>
          </button>
        ))}
      </div>
      </div>

      {tab === 'sugerencias' ? (
        <SuggestionsView householdId={profile?.default_household_id ?? undefined} />
      ) : (
        <>
          <div className="flex gap-2">
            <label className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl bg-white px-3 shadow-sm ring-1 ring-stone-200 transition focus-within:ring-2 focus-within:ring-brand-500">
              <Search className="size-5 shrink-0 text-stone-400" aria-hidden />
              <input
                type="search"
                enterKeyHint="search"
                value={q}
                onChange={(e) => set({ q: e.target.value })}
                placeholder="Plato o ingrediente: pollo, curry, garbanzos…"
                className="w-full min-w-0 bg-transparent py-3 text-base outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
                aria-label="Buscar por plato o ingrediente"
              />
              {q && (
                <button type="button" onClick={() => set({ q: null })} className="rounded-full p-1 text-stone-400 hover:bg-stone-100" aria-label="Borrar búsqueda">
                  <X className="size-4" />
                </button>
              )}
            </label>
            <button
              type="button"
              onClick={() => setSheet(true)}
              className={`relative flex shrink-0 items-center gap-1.5 rounded-2xl px-3.5 text-sm font-semibold shadow-sm ring-1 transition active:scale-95 ${
                panelCount ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-stone-700 ring-stone-200 hover:bg-stone-50'
              }`}
              aria-label={`Filtros${panelCount ? `: ${panelCount} activos` : ''}`}
            >
              <SlidersHorizontal className="size-5" aria-hidden />
              <span className="hidden min-[420px]:inline">Filtros</span>
              {panelCount > 0 && <span className="rounded-full bg-white px-1.5 text-xs font-bold text-brand-800">{panelCount}</span>}
            </button>
          </div>

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:-mx-8 md:px-8" role="group" aria-label="Tipo de plato">
            <button type="button" aria-pressed={!chip} onClick={() => set({ cat: null })} className={pill(!chip)}>
              Todas
            </button>
            {hasMine && (
              <button type="button" aria-pressed={chip === MINE} onClick={() => set({ cat: chip === MINE ? null : MINE })} className={pill(chip === MINE)}>
                ⭐ Mis recetas
              </button>
            )}
            <button type="button" aria-pressed={chip === QUICK} onClick={() => set({ cat: chip === QUICK ? null : QUICK })} className={pill(chip === QUICK)}>
              ⚡ Rápidas
            </button>
            {chips.map((t) => (
              <button key={t} type="button" aria-pressed={chip === t} onClick={() => set({ cat: chip === t ? null : t })} className={pill(chip === t)}>
                {TAG_EMOJI[t] ? `${TAG_EMOJI[t]} ` : ''}
                {t}
              </button>
            ))}
          </div>

          {(activePills.length > 0 || filtered) && (
            <div className="flex flex-wrap items-center gap-2">
              {activePills.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={p.clear}
                  className="flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-sm font-medium text-brand-800 ring-1 ring-brand-200 hover:bg-brand-100"
                  aria-label={`Quitar filtro ${p.label}`}
                >
                  {p.label} <X className="size-3.5" aria-hidden />
                </button>
              ))}
              {filtered && (
                <button type="button" onClick={clearAll} className="ml-auto rounded-full px-2.5 py-1 text-sm font-medium text-stone-500 hover:bg-stone-200">
                  Quitar todo
                </button>
              )}
            </div>
          )}

          {recipes.error && (
            <p role="alert" className="text-red-700">
              No se pudieron cargar las recetas: {recipes.error.message}
            </p>
          )}

          {!recipes.isPending && (
            <div className="-mb-1 flex items-center justify-between gap-2 text-sm text-stone-500">
              <span>
                {shown.length} receta{shown.length === 1 ? '' : 's'}
              </span>
              <label className="flex items-center gap-1">
                Ordenar:
                <select
                  value={sort}
                  onChange={(e) => set({ orden: e.target.value })}
                  className="rounded-lg bg-transparent py-0.5 font-medium text-stone-700 outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  aria-label="Ordenar"
                >
                  {SORTS.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {others.map(({ m, n }) => (
            <button
              key={m}
              type="button"
              onClick={() => selectTab(m)}
              className="flex items-center justify-between gap-2 rounded-2xl bg-white px-4 py-2.5 text-left text-sm text-stone-600 shadow-sm ring-1 ring-stone-200 hover:bg-stone-50"
            >
              <span>
                También hay <b className="text-stone-900">{n}</b> en {METHOD_LABEL[m]} con «{q.trim()}»
              </span>
              <ArrowRight className="size-4 shrink-0" aria-hidden />
            </button>
          ))}

          <div className="stagger grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8">
            {recipes.isPending
              ? Array.from({ length: 12 }, (_, i) => <RecipeCardSkeleton key={i} />)
              : shown.map((r) => <RecipeCard key={r.id} recipe={r} mine={!!profile && r.owner_id === profile.id} />)}
          </div>

          {!recipes.isPending && shown.length === 0 && (
            <div className="rounded-2xl bg-white p-8 text-center text-stone-500 shadow-sm ring-1 ring-stone-200">
              <p className="text-4xl" aria-hidden>
                🔎
              </p>
              <p className="mt-2 font-semibold text-stone-700">{q ? `Ninguna receta con «${q}»` : 'Ninguna receta con estos filtros'}</p>
              <p className="text-sm">Prueba con otra palabra, quita algún filtro o crea la tuya con «Nueva».</p>
              {filtered && (
                <button type="button" onClick={clearAll} className="mt-3 rounded-full bg-stone-900 px-4 py-2 text-sm font-semibold text-white">
                  Quitar filtros
                </button>
              )}
            </div>
          )}

          <BottomSheet open={sheet} onClose={() => setSheet(false)} title="Filtros">
            <div className="flex flex-col gap-5 pb-2">
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-semibold text-stone-500">Dificultad</legend>
                <div className="flex flex-wrap gap-2">
                  {DIFFS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={diff === d}
                      onClick={() => set({ dif: diff === d ? null : d })}
                      className={`rounded-full px-4 py-2 text-sm font-medium ring-1 transition active:scale-95 ${diff === d ? DIFF_TONE[d] : 'bg-white text-stone-700 ring-stone-200'}`}
                    >
                      {DIFFICULTY_LABEL[d]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-semibold text-stone-500">Tiempo total</legend>
                <div className="flex flex-wrap gap-2">
                  {TIMES.map((t) => (
                    <button key={t.key} type="button" aria-pressed={time === t.key} onClick={() => set({ t: t.key })} className={pill(time === t.key)}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              {cuisines.length > 0 && (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-semibold text-stone-500">Cocina del mundo</legend>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" aria-pressed={!cuisine} onClick={() => set({ cocina: null })} className={pill(!cuisine)}>
                      Todas
                    </button>
                    {cuisines.map(([c, n]) => (
                      <button key={c} type="button" aria-pressed={cuisine === c} onClick={() => set({ cocina: cuisine === c ? null : c })} className={pill(cuisine === c)}>
                        {CUISINES[c]} {c} <span className="opacity-60">{n}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
            </div>
            <div className="sticky bottom-0 -mx-5 flex gap-2 border-t border-stone-100 bg-white px-5 pt-3">
              <button
                type="button"
                onClick={() => set({ dif: null, cocina: null, t: null })}
                className="rounded-full px-4 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-100"
              >
                Limpiar
              </button>
              <button
                type="button"
                onClick={() => setSheet(false)}
                className="flex-1 rounded-full bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-800 active:scale-[0.98]"
              >
                Ver {shown.length} receta{shown.length === 1 ? '' : 's'}
              </button>
            </div>
          </BottomSheet>
        </>
      )}
    </section>
  )
}
