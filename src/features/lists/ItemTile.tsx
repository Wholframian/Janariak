import { useLongPress } from '@/hooks/useLongPress'
import { formatQuantity } from '@/lib/units'

interface Props {
  /** Emoji del ingrediente; sin icono se muestra la inicial en grande. */
  icon: string | null
  name: string
  quantity?: number | null
  unit?: string | null
  note?: string | null
  color: string
  variant: 'pending' | 'recent' | 'suggestion'
  badge?: string | null
  onTap: () => void
  onLongPress?: () => void
  /** Para animar el paso de una sección a otra (mismo valor en todas) */
  flipKey?: string
}

/** Tarjeta cuadrada: icono o inicial grande, nombre y cantidad. */
export function ItemTile({ icon, name, quantity, unit, note, color, variant, badge, onTap, onLongPress, flipKey }: Props) {
  const press = useLongPress(onTap, onLongPress ?? onTap)
  const amount = quantity != null ? `${formatQuantity(quantity, unit)}${unit && unit !== 'ud' ? ` ${unit}` : ''}` : null

  const style =
    variant === 'pending'
      ? { backgroundColor: color, color: 'white' }
      : variant === 'suggestion'
        ? { backgroundColor: `${color}1f`, color: '#1c1917', boxShadow: `inset 0 0 0 1.5px ${color}66` }
        : undefined

  return (
    <button
      type="button"
      {...press}
      data-flip={flipKey}
      style={style}
      className={`relative flex aspect-square select-none flex-col items-center justify-center gap-1 rounded-2xl p-1.5 text-center transition active:scale-95 ${
        variant === 'recent' ? 'bg-white text-stone-700 ring-1 ring-stone-200' : 'shadow-sm'
      }`}
      aria-label={`${name}${amount ? `, ${amount}` : ''}${badge ? `, ${badge}` : ''}`}
    >
      {badge && (
        <span className="absolute left-1.5 top-1.5 rounded-md bg-white/90 px-1 text-[9px] font-extrabold uppercase tracking-wide text-stone-800">
          {badge}
        </span>
      )}
      {icon ? (
        <span className="text-4xl leading-none" aria-hidden>
          {icon}
        </span>
      ) : (
        <span className="text-4xl font-black leading-none" aria-hidden>
          {name.trim().charAt(0).toUpperCase() || '?'}
        </span>
      )}
      <span className="line-clamp-2 text-[13px] font-semibold leading-tight">{name}</span>
      {(amount || note) && (
        <span className="line-clamp-1 text-[11px] leading-tight opacity-90">{[amount, note].filter(Boolean).join(' · ')}</span>
      )}
    </button>
  )
}
