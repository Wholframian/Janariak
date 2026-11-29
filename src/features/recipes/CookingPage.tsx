import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, ListChecks, Pause, Play, Thermometer, Timer as TimerIcon, X } from 'lucide-react'
import { BottomSheet } from '@/components/BottomSheet'
import { FullScreenSpinner } from '@/components/FullScreenSpinner'
import { useProfile } from '@/features/household/api'
import { formatQuantity } from '@/lib/units'
import { fetchRecipe, type Recipe } from './api'
import { clock, consumeFromPantry, finishSession, openSession, saveStep, useTimers, useWakeLock } from './cooking'

function IngredientList({ recipe, servings, checkable }: { recipe: Recipe; servings: number; checkable?: boolean }) {
  const [done, setDone] = useState<Set<string>>(new Set())
  const scale = servings / recipe.servings
  return (
    <ul className="flex flex-col divide-y divide-stone-100">
      {recipe.recipe_ingredients.map((ri) => {
        const qty = ri.quantity != null ? Math.round(ri.quantity * scale * 100) / 100 : null
        const checked = done.has(ri.id)
        const text = (
          <>
            <span className="w-8 text-center text-2xl" aria-hidden>
              {ri.ingredient.icon ?? '•'}
            </span>
            <span className={`flex flex-1 flex-col ${checked ? 'text-stone-400 line-through' : ''}`}>
              <span className="text-lg font-medium">
                {ri.ingredient.name}
                {ri.is_optional && <span className="ml-1 text-sm font-normal text-stone-400">(opcional)</span>}
              </span>
              <span className="text-stone-500">
                {[qty != null ? `${formatQuantity(qty, ri.unit_code)} ${ri.unit_code ?? ''}`.trim() : 'al gusto', ri.preparation]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
          </>
        )
        return (
          <li key={ri.id}>
            {checkable ? (
              <label className="flex cursor-pointer items-center gap-3 py-2.5">
                <input
                  type="checkbox"
                  className="size-5 accent-brand-700"
                  checked={checked}
                  onChange={() =>
                    setDone((s) => {
                      const n = new Set(s)
                      if (n.has(ri.id)) n.delete(ri.id)
                      else n.add(ri.id)
                      return n
                    })
                  }
                />
                {text}
              </label>
            ) : (
              <div className="flex items-center gap-3 py-2.5">{text}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function CookingPage() {
  const { recipeId = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: profile } = useProfile()
  const recipe = useQuery({ queryKey: ['recipe', recipeId], queryFn: () => fetchRecipe(recipeId) })
  const wanted = Number(params.get('raciones')) || null
  const session = useQuery({
    queryKey: ['cooking', recipeId],
    queryFn: () => openSession(recipeId, wanted ?? recipe.data!.servings),
    enabled: !!recipe.data,
    staleTime: Infinity,
  })
  useWakeLock()
  const { timers, left, start, toggle, remove } = useTimers()

  const [step, setStep] = useState<number | null>(null)
  const [showIngredients, setShowIngredients] = useState(false)
  const servings = wanted ?? session.data?.servings ?? recipe.data?.servings ?? 1
  const current = step ?? session.data?.current_step ?? 0

  // Guarda por dónde vas (para retomar en otro momento o en otro dispositivo)
  const sessionId = session.data?.id
  useEffect(() => {
    if (sessionId && step != null) saveStep(sessionId, step, servings).catch(() => {})
  }, [sessionId, step, servings])

  const consume = useMutation({
    mutationFn: () => consumeFromPantry(recipeId, profile!.default_household_id!, servings),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pantry'] })
      qc.invalidateQueries({ queryKey: ['suggestions'] })
      qc.invalidateQueries({ queryKey: ['availability'] })
    },
  })
  const finish = useMutation({
    mutationFn: async () => {
      if (sessionId) await finishSession(sessionId)
    },
    onSuccess: () => {
      qc.removeQueries({ queryKey: ['cooking', recipeId] })
      navigate(`/recetas/${recipeId}`, { replace: true })
    },
  })

  // Deslizar para cambiar de paso
  const touch = useRef<number | null>(null)

  if (recipe.isPending || session.isPending) return <FullScreenSpinner />
  if (recipe.error || session.error)
    return (
      <p role="alert" className="mt-8 px-4 text-center text-red-700">
        {(recipe.error ?? session.error)?.message}
      </p>
    )

  const r = recipe.data
  const steps = r.recipe_steps
  const last = steps.length + 1 // 0 = ingredientes, 1..n = pasos, n+1 = fin
  const at = Math.min(Math.max(current, 0), last)
  const go = (n: number) => setStep(Math.min(Math.max(n, 0), last))
  const s = at >= 1 && at <= steps.length ? steps[at - 1] : null
  const timerKey = s ? `paso-${s.position}` : ''
  const stepTimer = timers.find((t) => t.key === timerKey)

  return (
    <div
      className="mx-auto flex h-full max-w-2xl flex-col bg-stone-50"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current == null) return
        const dx = e.changedTouches[0].clientX - touch.current
        touch.current = null
        if (Math.abs(dx) > 70) go(at + (dx < 0 ? 1 : -1))
      }}
    >
      <header className="flex items-center gap-2 px-4 pb-2 pt-[max(env(safe-area-inset-top),1rem)]">
        <Link to={`/recetas/${recipeId}`} className="-ml-2 rounded-full p-2 text-stone-600 hover:bg-stone-200" aria-label="Salir del modo cocina">
          <X className="size-6" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-stone-500">{r.title}</p>
          <p className="text-xs text-stone-400">{servings} raciones</p>
        </div>
        <button
          type="button"
          onClick={() => setShowIngredients(true)}
          className="flex items-center gap-1 rounded-full bg-white px-3 py-2 text-sm font-semibold text-stone-700 shadow-sm ring-1 ring-stone-200"
        >
          <ListChecks className="size-4" /> Ingredientes
        </button>
      </header>

      <div className="flex gap-1 px-4" aria-label={`Paso ${at} de ${steps.length}`}>
        {Array.from({ length: last + 1 }, (_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => go(i)}
            className={`h-1.5 flex-1 rounded-full ${i <= at ? 'bg-brand-600' : 'bg-stone-200'}`}
            aria-label={i === 0 ? 'Ingredientes' : i === last ? 'Final' : `Paso ${i}`}
          />
        ))}
      </div>

      <main className="flex flex-1 flex-col overflow-y-auto px-5 py-6">
        {at === 0 && (
          <>
            <p className="text-sm font-bold uppercase tracking-wide text-brand-700">Antes de empezar</p>
            <h1 className="mb-4 mt-1 text-3xl font-bold">Prepara los ingredientes</h1>
            <IngredientList recipe={r} servings={servings} checkable />
          </>
        )}

        {s && (
          <>
            <p className="text-sm font-bold uppercase tracking-wide text-brand-700">
              Paso {s.position} de {steps.length}
            </p>
            {s.title && <h2 className="mt-1 text-xl font-bold">{s.title}</h2>}
            <p className="mt-3 text-2xl leading-snug sm:text-3xl">{s.instruction}</p>
            {(s.temperature_c != null || s.speed) && (
              <div className="mt-5 flex flex-wrap gap-2">
                {s.temperature_c != null && (
                  <span className="flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1.5 font-semibold text-orange-800">
                    <Thermometer className="size-5" /> {s.temperature_c} °C
                  </span>
                )}
                {s.speed && <span className="rounded-full bg-stone-200 px-3 py-1.5 font-semibold text-stone-700">Velocidad {s.speed}</span>}
              </div>
            )}
            {s.duration_seconds ? (
              <div className="mt-6 flex flex-col items-center gap-3 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
                <span className={`font-mono text-6xl font-bold tabular-nums ${stepTimer?.done ? 'animate-pulse text-red-600' : ''}`}>
                  {clock(stepTimer ? left(stepTimer) : s.duration_seconds * 1000)}
                </span>
                {stepTimer?.done ? (
                  <button type="button" onClick={() => remove(timerKey)} className="rounded-full bg-red-600 px-6 py-3 font-semibold text-white">
                    ¡Listo! Parar aviso
                  </button>
                ) : stepTimer ? (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => toggle(timerKey)} className="flex items-center gap-2 rounded-full bg-brand-700 px-6 py-3 font-semibold text-white">
                      {stepTimer.endsAt ? <Pause className="size-5" /> : <Play className="size-5" />}
                      {stepTimer.endsAt ? 'Pausar' : 'Seguir'}
                    </button>
                    <button type="button" onClick={() => remove(timerKey)} className="rounded-full bg-stone-100 px-5 py-3 font-semibold text-stone-700">
                      Quitar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => start(timerKey, `Paso ${s.position}`, s.duration_seconds! * 1000)}
                    className="flex items-center gap-2 rounded-full bg-brand-700 px-6 py-3 font-semibold text-white"
                  >
                    <TimerIcon className="size-5" /> Iniciar temporizador
                  </button>
                )}
              </div>
            ) : null}
          </>
        )}

        {at === last && (
          <div className="flex flex-col items-center gap-4 text-center">
            <p className="text-6xl">🍽️</p>
            <h1 className="text-3xl font-bold">¡Que aproveche!</h1>
            <p className="text-stone-600">¿Quieres que quite de la despensa lo que has usado?</p>
            {consume.isSuccess ? (
              <div className="w-full rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-stone-200">
                {consume.data.length === 0 ? (
                  <p className="text-stone-600">No había nada que descontar.</p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {consume.data.map((c) => (
                      <li key={c.ingredient_id} className="flex justify-between gap-2">
                        <span>{c.name}</span>
                        <span className="text-stone-500">
                          {c.remaining > 0 ? `quedan ${formatQuantity(c.remaining, c.unit_code)} ${c.unit_code ?? ''}` : 'se ha acabado'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => consume.mutate()}
                disabled={consume.isPending || !profile?.default_household_id}
                className="w-full rounded-xl bg-amber-100 py-3 font-semibold text-amber-900 disabled:opacity-60"
              >
                {consume.isPending ? 'Descontando…' : 'Sí, descontar de la despensa'}
              </button>
            )}
            {consume.error && <p className="text-sm text-red-700">{consume.error.message}</p>}
            <button
              type="button"
              onClick={() => finish.mutate()}
              disabled={finish.isPending}
              className="w-full rounded-xl bg-brand-700 py-3 font-semibold text-white disabled:opacity-60"
            >
              Terminar
            </button>
          </div>
        )}
      </main>

      {/* Temporizadores de otros pasos que siguen corriendo */}
      {timers.filter((t) => t.key !== timerKey).length > 0 && (
        <div className="flex flex-wrap gap-2 px-4 pb-2">
          {timers
            .filter((t) => t.key !== timerKey)
            .map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => (t.done ? remove(t.key) : toggle(t.key))}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${t.done ? 'animate-pulse bg-red-600 text-white' : 'bg-white text-stone-700 shadow-sm ring-1 ring-stone-200'}`}
              >
                <TimerIcon className="size-4" /> {t.label} · {t.done ? '¡listo!' : clock(left(t))}
              </button>
            ))}
        </div>
      )}

      <nav className="grid grid-cols-2 gap-3 px-4 pb-[max(env(safe-area-inset-bottom),1rem)] pt-2">
        <button
          type="button"
          onClick={() => go(at - 1)}
          disabled={at === 0}
          className="flex items-center justify-center gap-1 rounded-2xl bg-white py-4 text-lg font-semibold text-stone-700 shadow-sm ring-1 ring-stone-200 disabled:opacity-40"
        >
          <ChevronLeft className="size-6" /> Atrás
        </button>
        <button
          type="button"
          onClick={() => go(at + 1)}
          disabled={at === last}
          className="flex items-center justify-center gap-1 rounded-2xl bg-brand-700 py-4 text-lg font-semibold text-white shadow disabled:opacity-40"
        >
          {at === 0 ? 'Empezar' : at === steps.length ? 'Terminar' : 'Siguiente'} <ChevronRight className="size-6" />
        </button>
      </nav>

      <BottomSheet open={showIngredients} onClose={() => setShowIngredients(false)} title={`Ingredientes · ${servings} rac.`}>
        <IngredientList recipe={r} servings={servings} />
      </BottomSheet>
    </div>
  )
}
