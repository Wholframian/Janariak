import type { Category } from './api'

/** Fila de secciones para filtrar o explorar el catálogo. */
export function CategoryChips({
  categories,
  counts,
  value,
  onChange,
}: {
  categories: Category[]
  counts: Map<number, number>
  value: number | null
  onChange: (id: number | null) => void
}) {
  const visible = categories.filter((c) => (counts.get(c.id) ?? 0) > 0)
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="tablist" aria-label="Secciones">
      <Chip active={value == null} onClick={() => onChange(null)} label="Todo" />
      {visible.map((c) => (
        <Chip
          key={c.id}
          active={value === c.id}
          onClick={() => onChange(value === c.id ? null : c.id)}
          label={c.name}
          color={c.color}
        />
      ))}
    </div>
  )
}

function Chip({ active, onClick, label, color }: { active: boolean; onClick: () => void; label: string; color?: string }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ring-1 transition ${
        active ? 'bg-stone-800 text-white ring-stone-800' : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-100'
      }`}
    >
      {color && <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} aria-hidden />}
      {label}
    </button>
  )
}
