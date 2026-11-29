import { Link } from 'react-router'
import { Clock } from 'lucide-react'
import { DIFFICULTY_LABEL, formatMinutes, imageUrl, totalMinutes, type Difficulty, type RecipeSummary } from './api'

const DOT: Record<Difficulty, string> = { easy: 'bg-emerald-500', medium: 'bg-amber-500', hard: 'bg-rose-500' }
const TINTS = ['bg-amber-50', 'bg-emerald-50', 'bg-orange-50', 'bg-sky-50', 'bg-rose-50', 'bg-lime-50', 'bg-violet-50', 'bg-yellow-50']
const tint = (s: string) => TINTS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length]

/** Tarjeta compacta: foto o emoji, título y tiempo. */
export function RecipeCard({ recipe: r, mine }: { recipe: RecipeSummary; mine: boolean }) {
  const img = imageUrl(r.image_path)
  const mins = totalMinutes(r)
  return (
    <Link
      to={`/recetas/${r.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200 transition duration-150 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-brand-600"
    >
      <div className={`relative flex aspect-square items-center justify-center ${tint(r.title)}`}>
        {img ? (
          <img src={img} alt="" className="size-full object-cover" loading="lazy" decoding="async" />
        ) : (
          <span className="text-4xl transition duration-200 group-hover:scale-110 sm:text-5xl" aria-hidden>
            {r.emoji ?? '🍲'}
          </span>
        )}
        {mine && (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-800 shadow-sm">
            Tuya
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-0.5 p-2">
        <span className="line-clamp-2 text-[13px] font-semibold leading-snug text-stone-800">{r.title}</span>
        <span className="mt-auto flex items-center gap-1.5 text-[11px] text-stone-500">
          {mins > 0 && (
            <span className="flex items-center gap-0.5">
              <Clock className="size-3" aria-hidden /> {formatMinutes(mins)}
            </span>
          )}
          {r.difficulty && (
            <span className="ml-auto flex items-center gap-1" title={`Dificultad ${DIFFICULTY_LABEL[r.difficulty].toLowerCase()}`}>
              <span className={`size-2 rounded-full ${DOT[r.difficulty]}`} aria-hidden />
              <span className="hidden min-[420px]:inline">{DIFFICULTY_LABEL[r.difficulty]}</span>
            </span>
          )}
        </span>
      </div>
    </Link>
  )
}

export function RecipeCardSkeleton() {
  return (
    <div className="flex animate-pulse flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200" aria-hidden>
      <div className="aspect-square bg-stone-100" />
      <div className="flex flex-col gap-1.5 p-2">
        <div className="h-3 w-4/5 rounded bg-stone-100" />
        <div className="h-2.5 w-1/3 rounded bg-stone-100" />
      </div>
    </div>
  )
}
