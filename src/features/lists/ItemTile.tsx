import { useLongPress } from '@/hooks/useLongPress'
import { formatQuantity } from '@/lib/units'

interface Props {
  icon: string
  name: string
  quantity?: number | null
  unit?: string | null
  note?: string | null
  color: string
  variant: 'pending' | 'recent' | 'suggestion'
  onTap: () => void
  onLongPress?: () => void
}

/** Tarjeta cuadrada al estilo Bring!: icono grande, nombre y cantidad. */
export function ItemTile({ icon, name, quantity, unit, note, color, variant, onTap, onLongPress }: Props) {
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
      style={style}
      className={`flex aspect-square select-none flex-col items-center justify-center gap-1 rounded-2xl p-1.5 text-center transition active:scale-95 ${
        variant === 'recent' ? 'bg-stone-200 text-stone-600' : 'shadow-sm'
      }`}
      aria-label={`${name}${amount ? `, ${amount}` : ''}`}
    >
      <span className="text-3xl leading-none" aria-hidden>
        {icon}
      </span>
      <span className="line-clamp-2 text-[13px] font-semibold leading-tight">{name}</span>
      {(amount || note) && (
        <span className="line-clamp-1 text-[11px] leading-tight opacity-90">{[amount, note].filter(Boolean).join(' · ')}</span>
      )}
    </button>
  )
}
