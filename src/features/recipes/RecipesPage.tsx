import { useDeferredValue, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowDownUp, Blend, Clock, CookingPot, Gauge, Globe, Plus, Search, Sparkles, X } from 'lucide-react'
import { useProfile } from '@/features/household/api'
import { DIFFICULTY_LABEL, fetchRecipes, totalMinutes, type Difficulty, type Method } from './api'
import { RecipeCard, RecipeCardSkeleton } from './RecipeCard'
import { SuggestionsView } from './SuggestionsView'

type Tab = Method | 'sugerencias'
const TABS: { key: Tab; label: string; icon: typeof Blend }[] = [
  { key: 'cocina', label: 'Cocina', icon: CookingPot },
  { key: 'thermomix', label: 'Thermomix', icon: Blend },
  { key: 'sugerencias', label: '¿Qué cocino?', icon: Sparkles },
]
const MINE = '__mias__'
const TIMES = [
  { key: 'all', label: 'Cualquier tiempo', test: () => true },
  { key: '20', label: 'Hasta 20 min', test: (m: number) => m > 0 && m <= 20 },
  { key: '45', label: 'Hasta 45 min', test: (m: number) => m > 0 && m <= 45 },
  { key: '60', label: 'Hasta 1 h', test: (m: number) => m > 0 && m <= 60 },
  { key: 'more', label: 'Más de 1 h', test: (m: number) => m > 60 },
] as const
type TimeKey = (typeof TIMES)[number]['key']
const SORTS = [
  { key: 'az', label: 'A–Z' },
  { key: 'fast', label: 'Más rápidas' },
  { key: 'easy', label: 'Más fáciles' },
] as const
type SortKey = (typeof SORTS)[number]['key']
const DIFF_ORDER: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 }
const DIFFS: Difficulty[] = ['easy', 'medium', 'hard']
const DIFF_TONE: Record<Difficulty, string> = {
  easy: 'bg-emerald-600 text-white',
  medium: 'bg-amber-500 text-white',
  hard: 'bg-rose-600 text-white',
}
// Etiquetas que indican la cocina de origen: van en su propio desplegable, no en los chips
const CUISINES: Record<string, string> = {
  India: '🇮🇳', Tailandia: '🇹🇭', China: '🇨🇳', Japón: '🇯🇵', Corea: '🇰🇷', Vietnam: '🇻🇳', Indonesia: '🇮🇩',
  Malasia: '🇲🇾', Filipinas: '🇵🇭', México: '🇲🇽', Perú: '🇵🇪', Venezuela: '🇻🇪', Argentina: '🇦🇷',
  'Estados Unidos': '🇺🇸', Hawái: '🌺', Italia: '🇮🇹', Francia: '🇫🇷', Grecia: '🇬🇷', Hungría: '🇭🇺', Suecia: '🇸🇪',
  'Reino Unido': '🇬🇧', Turquía: '🇹🇷', Marruecos: '🇲🇦', 'Oriente Medio': '🧆',
}
const isCuisine = (t: string) => t in CUISINES
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function RecipesPage() {
  const [params, setParams] = useSearchParams()
  const ver = params.get('ver')
  const tab: Tab = ver === 'sugerencias' || ver === 'thermomix' ? ver : 'cocina'
  const [q, setQ] = useState('')
  const [chip, setChip] = useState<string | null>(null)
  const [diff, setDiff] = useState<Difficulty | null>(null)
  const [cuisine, setCuisine] = useState('')
  const [time, setTime] = useState<TimeKey>('all')
  const [sort, setSort] = useState<SortKey>('az')
  const deferredQ = useDeferredValue(q)
  const { data: profile } = useProfile()
  const navigate = useNavigate()
  const recipes = useQuery({ queryKey: ['recipes'], queryFn: fetchRecipes, staleTime: 5 * 60_000 })

  const ofMethod = useMemo(() => (recipes.data ?? []).filter((r) => r.method === tab), [recipes.data, tab])
  const tags = useMemo(() => {
    const count = new Map<string, number>()
    for (const r of ofMethod) for (const t of r.tags) if (!isCuisine(t)) count.set(t, (count.get(t) ?? 0) + 1)
    return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')).map(([t]) => t)
  }, [ofMethod])
  const cuisines = useMemo(() => {
    const count = new Map<string, number>()
    for (const r of ofMethod) for (const t of r.tags) if (isCuisine(t)) count.set(t, (count.get(t) ?? 0) + 1)
    return [...count.entries()].sort((a, b) => a[0].localeCompare(b[0], 'es'))
  }, [ofMethod])
  const hasMine = ofMethod.some((r) => r.owner_id === profile?.id)

  const shown = useMemo(() => {
    const term = norm(deferredQ.trim())
    return ofMethod
      .filter((r) => (chip === MINE ? r.owner_id === profile?.id : !chip || r.tags.includes(chip)))
      .filter((r) => !diff || r.difficulty === diff)
      .filter((r) => !cuisine || r.tags.includes(cuisine))
      .filter((r) => TIMES.find((t) => t.key === time)!.test(totalMinutes(r)))
      .filter((r) => !term || norm(r.title).includes(term) || r.tags.some((t) => norm(t).includes(term)))
      .sort((a, b) => {
        if (sort === 'fast') return (totalMinutes(a) || 999) - (totalMinutes(b) || 999) || a.title.localeCompare(b.title, 'es')
        if (sort === 'easy')
          return DIFF_ORDER[a.difficulty ?? 'medium'] - DIFF_ORDER[b.difficulty ?? 'medium'] || totalMinutes(a) - totalMinutes(b)
        return Number(b.owner_id === profile?.id) - Number(a.owner_id === profile?.id) || a.title.localeCompare(b.title, 'es')
      })
  }, [ofMethod, chip, diff, cuisine, time, sort, deferredQ, profile?.id])
  const filtered = !!(chip || diff || cuisine || time !== 'all' || q)
  const clearAll = () => {
    setChip(null)
    setDiff(null)
    setCuisine('')
    setTime('all')
    setQ('')
  }

  const selectTab = (key: Tab) => {
    setChip(null)
    setCuisine('')
    setParams(key === 'cocina' ? {} : { ver: key }, { replace: true })
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Recetas</h1>
        <button
          type="button"
          onClick={() => navigate(`/recetas/nueva${tab === 'thermomix' ? '?metodo=thermomix' : ''}`)}
          className="flex items-center gap-1 rounded-full bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800 active:scale-95"
        >
          <Plus className="size-4" /> Nueva
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-stone-200/70 p-1 text-sm font-semibold md:max-w-xl" role="tablist" aria-label="Tipo de receta">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => selectTab(key)}
            className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-1 py-2 transition ${
              tab === key ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Icon className="hidden size-4 shrink-0 min-[400px]:block" aria-hidden />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {tab === 'sugerencias' ? (
        <SuggestionsView householdId={profile?.default_household_id ?? undefined} />
      ) : (
        <>
          <label className="flex items-center gap-2 rounded-2xl bg-white px-3 shadow-sm ring-1 ring-stone-200 transition focus-within:ring-2 focus-within:ring-brand-500">
            <Search className="size-5 shrink-0 text-stone-400" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tab === 'thermomix' ? 'Buscar en Thermomix…' : 'Buscar receta…'}
              className="w-full bg-transparent py-3 text-base outline-none [&::-webkit-search-cancel-button]:hidden"
              aria-label="Buscar receta"
            />
            {q && (
              <button type="button" onClick={() => setQ('')} className="rounded-full p-1 text-stone-400 hover:bg-stone-100" aria-label="Borrar búsqueda">
                <X className="size-4" />
              </button>
            )}
          </label>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Dificultad, tiempo y orden">
            <div className="flex rounded-full bg-white p-0.5 ring-1 ring-stone-200" role="group" aria-label="Dificultad">
              <Gauge className="mx-1.5 size-4 self-center text-stone-400" aria-hidden />
              {DIFFS.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={diff === d}
                  onClick={() => setDiff(diff === d ? null : d)}
                  className={`rounded-full px-3 py-1 text-sm font-medium transition active:scale-95 ${diff === d ? DIFF_TONE[d] : 'text-stone-600 hover:bg-stone-100'}`}
                >
                  {DIFFICULTY_LABEL[d]}
                </button>
              ))}
            </div>
            {cuisines.length > 0 && (
              <label className="flex items-center gap-1 rounded-full bg-white py-0.5 pl-2.5 pr-1 ring-1 ring-stone-200">
                <Globe className="size-4 text-stone-400" aria-hidden />
                <select
                  value={cuisine}
                  onChange={(e) => setCuisine(e.target.value)}
                  className={`max-w-44 bg-transparent py-1 pr-1 text-sm font-medium outline-none ${cuisine ? 'text-brand-800' : 'text-stone-600'}`}
                  aria-label="Cocina del mundo"
                >
                  <option value="">Todas las cocinas</option>
                  {cuisines.map(([c, n]) => (
                    <option key={c} value={c}>
                      {CUISINES[c]} {c} ({n})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex items-center gap-1 rounded-full bg-white py-0.5 pl-2.5 pr-1 ring-1 ring-stone-200">
              <Clock className="size-4 text-stone-400" aria-hidden />
              <select
                value={time}
                onChange={(e) => setTime(e.target.value as TimeKey)}
                className={`bg-transparent py-1 pr-1 text-sm font-medium outline-none ${time !== 'all' ? 'text-brand-800' : 'text-stone-600'}`}
                aria-label="Tiempo total"
              >
                {TIMES.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1 rounded-full bg-white py-0.5 pl-2.5 pr-1 ring-1 ring-stone-200">
              <ArrowDownUp className="size-4 text-stone-400" aria-hidden />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="bg-transparent py-1 pr-1 text-sm font-medium text-stone-600 outline-none"
                aria-label="Ordenar"
              >
                {SORTS.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            {filtered && (
              <button type="button" onClick={clearAll} className="ml-auto flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium text-stone-500 hover:bg-stone-200">
                <X className="size-4" aria-hidden /> Quitar filtros
              </button>
            )}
          </div>

          {tags.length > 0 && (
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:-mx-8 md:px-8" role="group" aria-label="Filtrar">
              {[
                { key: null, label: 'Todas' },
                ...(hasMine ? [{ key: MINE, label: 'Mis recetas' }] : []),
                ...tags.map((t) => ({ key: t, label: t })),
              ].map(({ key, label }) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={chip === key}
                  onClick={() => setChip(chip === key ? null : key)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition active:scale-95 ${
                    chip === key ? 'bg-stone-900 text-white' : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {recipes.error && (
            <p role="alert" className="text-red-700">
              No se pudieron cargar las recetas: {recipes.error.message}
            </p>
          )}

          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8">
            {recipes.isPending
              ? Array.from({ length: 12 }, (_, i) => <RecipeCardSkeleton key={i} />)
              : shown.map((r) => <RecipeCard key={r.id} recipe={r} mine={!!profile && r.owner_id === profile.id} />)}
          </div>

          {!recipes.isPending && shown.length === 0 && (
            <div className="rounded-2xl bg-white p-8 text-center text-stone-500 shadow-sm ring-1 ring-stone-200">
              <p className="text-4xl" aria-hidden>
                🔎
              </p>
              <p className="mt-2 font-semibold text-stone-700">{q ? `Ninguna receta con «${q}»` : 'Aún no hay recetas aquí'}</p>
              <p className="text-sm">Prueba con otra palabra o crea la tuya con «Nueva».</p>
            </div>
          )}
          {!recipes.isPending && shown.length > 0 && (
            <p className="text-center text-xs text-stone-400">
              {shown.length} receta{shown.length === 1 ? '' : 's'}
            </p>
          )}
        </>
      )}
    </section>
  )
}
