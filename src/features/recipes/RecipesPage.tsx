import { useDeferredValue, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Blend, CookingPot, Plus, Search, Sparkles, X } from 'lucide-react'
import { useProfile } from '@/features/household/api'
import { fetchRecipes, type Method } from './api'
import { RecipeCard, RecipeCardSkeleton } from './RecipeCard'
import { SuggestionsView } from './SuggestionsView'

type Tab = Method | 'sugerencias'
const TABS: { key: Tab; label: string; icon: typeof Blend }[] = [
  { key: 'cocina', label: 'Cocina', icon: CookingPot },
  { key: 'thermomix', label: 'Thermomix', icon: Blend },
  { key: 'sugerencias', label: '¿Qué cocino?', icon: Sparkles },
]
const MINE = '__mias__'
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function RecipesPage() {
  const [params, setParams] = useSearchParams()
  const ver = params.get('ver')
  const tab: Tab = ver === 'sugerencias' || ver === 'thermomix' ? ver : 'cocina'
  const [q, setQ] = useState('')
  const [chip, setChip] = useState<string | null>(null)
  const deferredQ = useDeferredValue(q)
  const { data: profile } = useProfile()
  const navigate = useNavigate()
  const recipes = useQuery({ queryKey: ['recipes'], queryFn: fetchRecipes, staleTime: 5 * 60_000 })

  const ofMethod = useMemo(() => (recipes.data ?? []).filter((r) => r.method === tab), [recipes.data, tab])
  const tags = useMemo(() => {
    const count = new Map<string, number>()
    for (const r of ofMethod) for (const t of r.tags) count.set(t, (count.get(t) ?? 0) + 1)
    return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')).map(([t]) => t)
  }, [ofMethod])
  const hasMine = ofMethod.some((r) => r.owner_id === profile?.id)

  const shown = useMemo(() => {
    const term = norm(deferredQ.trim())
    return ofMethod
      .filter((r) => (chip === MINE ? r.owner_id === profile?.id : !chip || r.tags.includes(chip)))
      .filter((r) => !term || norm(r.title).includes(term) || r.tags.some((t) => norm(t).includes(term)))
      .sort((a, b) => Number(b.owner_id === profile?.id) - Number(a.owner_id === profile?.id) || a.title.localeCompare(b.title, 'es'))
  }, [ofMethod, chip, deferredQ, profile?.id])

  const selectTab = (key: Tab) => {
    setChip(null)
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
