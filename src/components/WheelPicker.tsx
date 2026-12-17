import { useEffect, useRef } from 'react'
import { pad } from '@/lib/time'

const ROW = 40 // alto de cada fila
const VISIBLE = 5 // filas a la vista (la del centro es la elegida)

/** Una columna de la ruleta: se desliza con el dedo y se queda encajada en un valor. */
function WheelColumn({ values, value, onChange, label, format = (v) => String(v) }: { values: number[]; value: number; onChange: (v: number) => void; label: string; format?: (v: number) => string }) {
  const ref = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const index = Math.max(0, values.indexOf(value))

  // Coloca la ruleta en el valor actual (al abrir o si cambia desde fuera)
  useEffect(() => {
    const el = ref.current
    if (el && Math.round(el.scrollTop / ROW) !== index) el.scrollTo({ top: index * ROW, behavior: el.dataset.ready ? 'smooth' : 'instant' })
    if (el) el.dataset.ready = '1'
  }, [index])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const onScroll = () => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const el = ref.current
      if (!el) return
      const i = Math.min(values.length - 1, Math.max(0, Math.round(el.scrollTop / ROW)))
      if (values[i] !== value) {
        onChange(values[i])
        navigator.vibrate?.(5)
      }
    }, 90)
  }

  return (
    <div
      ref={ref}
      role="listbox"
      aria-label={label}
      tabIndex={0}
      onScroll={onScroll}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
        e.preventDefault()
        const i = Math.min(values.length - 1, Math.max(0, index + (e.key === 'ArrowDown' ? 1 : -1)))
        onChange(values[i])
      }}
      className="relative z-10 h-full w-16 snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ paddingBlock: ROW * Math.floor(VISIBLE / 2) }}
    >
      {values.map((v, i) => (
        <button
          key={v}
          type="button"
          role="option"
          aria-selected={i === index}
          onClick={() => onChange(v)}
          className={`flex w-full snap-center items-center justify-center text-xl tabular-nums transition-colors ${i === index ? 'font-semibold text-stone-900' : 'text-stone-400'}`}
          style={{ height: ROW }}
        >
          {format(v)}
        </button>
      ))}
    </div>
  )
}

const HOURS = Array.from({ length: 24 }, (_, i) => i)

/** Ruleta de hora y minutos (de 5 en 5), como la de los relojes del móvil. Valor «HH:MM». */
export function TimeWheel({ value, onChange, step = 5 }: { value: string; onChange: (v: string) => void; step?: number }) {
  const [h, m] = value.split(':').map(Number)
  const minutes = Array.from({ length: 60 / step }, (_, i) => i * step)
  if (!minutes.includes(m)) minutes.splice(minutes.findIndex((x) => x > m) === -1 ? minutes.length : minutes.findIndex((x) => x > m), 0, m)
  return (
    <div
      className="relative flex justify-center gap-2 overflow-hidden [mask-image:linear-gradient(transparent,#000_30%,#000_70%,transparent)]"
      style={{ height: ROW * VISIBLE }}
    >
      <div className="pointer-events-none absolute inset-x-0 rounded-2xl bg-stone-100" style={{ top: ROW * Math.floor(VISIBLE / 2), height: ROW }} aria-hidden />
      <WheelColumn label="Hora" values={HOURS} value={h} onChange={(nh) => onChange(`${pad(nh)}:${pad(m)}`)} />
      <WheelColumn label="Minutos" values={minutes} value={m} format={pad} onChange={(nm) => onChange(`${pad(h)}:${pad(nm)}`)} />
    </div>
  )
}
