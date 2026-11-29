import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Clock } from 'lucide-react'
import { fetchCatalog } from '@/features/lists/api'
import { fetchSuggestions, usePantry } from '@/features/pantry/api'
import { formatMinutes, imageUrl } from './api'

/** Dirección B: recetas que puedes hacer con lo que hay en casa. */
export function SuggestionsView({ householdId }: { householdId: string | undefined }) {
  const [withList, setWithList] = useState(false)
  const pantry = usePantry(householdId)
  const suggestions = useQuery({
    queryKey: ['suggestions', householdId, withList],
    queryFn: () => fetchSuggestions(householdId!, withList),
    enabled: !!householdId,
  })
  const catalog = useQuery({ queryKey: ['catalog'], queryFn: fetchCatalog, staleTime: 10 * 60_000 })
  const names = useMemo(() => new Map((catalog.data ?? []).map((c) => [c.id, c])), [catalog.data])

  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-2 text-sm text-stone-600">
        <input type="checkbox" checked={withList} onChange={(e) => setWithList(e.target.checked)} />
        Contar también lo que ya está en la lista de la compra
      </label>

      {suggestions.error && <p role="alert" className="text-red-700">{suggestions.error.message}</p>}

      {suggestions.data?.length === 0 && (
        <div className="rounded-2xl bg-white p-6 text-center text-sm text-stone-500 shadow-sm ring-1 ring-stone-200">
          {pantry.data?.length === 0 ? (
            <>
              La despensa está vacía, así que aún no puedo sugerirte nada.{' '}
              <Link to="/despensa" className="font-semibold text-brand-800 underline">
                Añade lo que tienes en casa
              </Link>
              .
            </>
          ) : (
            'Con lo que hay en casa no sale ninguna receta a la que le falten 3 cosas o menos.'
          )}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
      {suggestions.data?.map((s) => {
        const img = imageUrl(s.image_path)
        const pct = Math.round(s.coverage * 100)
        return (
          <Link
            key={s.recipe_id}
            to={`/recetas/${s.recipe_id}`}
            className="flex gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-200 transition hover:shadow-md active:scale-[0.99]"
          >
            <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-50 text-3xl">
              {img ? <img src={img} alt="" className="size-full object-cover" loading="lazy" /> : (s.emoji ?? '🍲')}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-start justify-between gap-2">
                <span className="flex flex-col">
                  <span className="font-semibold leading-tight">{s.title}</span>
                  {s.method === 'thermomix' && <span className="text-[11px] font-semibold uppercase tracking-wide text-violet-700">Thermomix</span>}
                </span>
                {s.missing_count === 0 ? (
                  <span className="shrink-0 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-800">¡Lo tienes todo!</span>
                ) : (
                  <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                    Faltan {s.missing_count}
                  </span>
                )}
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-stone-100" aria-label={`Tienes ${s.have_count} de ${s.required_count}`}>
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
              </div>
              <span className="text-xs text-stone-500">
                Tienes {s.have_count} de {s.required_count}
                {s.total_minutes > 0 && (
                  <>
                    {' · '}
                    <Clock className="inline size-3" /> {formatMinutes(s.total_minutes)}
                  </>
                )}
              </span>
              {s.missing_ingredient_ids.length > 0 && (
                <span className="line-clamp-2 text-xs text-stone-600">
                  Falta: {s.missing_ingredient_ids.map((id) => names.get(id)?.name ?? '…').join(', ')}
                </span>
              )}
            </div>
          </Link>
        )
      })}
      </div>
    </div>
  )
}
