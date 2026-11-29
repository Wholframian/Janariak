import { RotateCcw, Thermometer, Timer, Gauge, CloudFog } from 'lucide-react'
import { formatDuration, type RecipeStep } from './api'

type Step = Pick<RecipeStep, 'duration_seconds' | 'temperature_c' | 'speed' | 'reverse_blade' | 'technique'>

/** Fichas con los parámetros de un paso: tiempo, temperatura / Varoma, velocidad y giro inverso. */
export function StepParams({ step, size = 'sm', hideTime }: { step: Step; size?: 'sm' | 'lg'; hideTime?: boolean }) {
  const varoma = step.technique === 'varoma'
  const chips: { key: string; icon: typeof Timer; label: string; tone: string }[] = []
  if (step.duration_seconds && !hideTime)
    chips.push({ key: 't', icon: Timer, label: formatDuration(step.duration_seconds), tone: 'bg-stone-100 text-stone-700' })
  if (varoma) chips.push({ key: 'v', icon: CloudFog, label: 'Varoma', tone: 'bg-sky-100 text-sky-800' })
  else if (step.temperature_c != null)
    chips.push({ key: 'c', icon: Thermometer, label: `${step.temperature_c} °C`, tone: 'bg-orange-100 text-orange-800' })
  if (step.speed)
    chips.push({
      key: 's',
      icon: Gauge,
      label: /^\d/.test(step.speed) ? `Vel. ${step.speed}` : step.speed[0].toUpperCase() + step.speed.slice(1),
      tone: 'bg-violet-100 text-violet-800',
    })
  if (step.reverse_blade) chips.push({ key: 'r', icon: RotateCcw, label: 'Giro inverso', tone: 'bg-amber-100 text-amber-800' })
  if (chips.length === 0) return null
  const big = size === 'lg'
  return (
    <div className={`flex flex-wrap ${big ? 'gap-2' : 'gap-1.5'}`}>
      {chips.map(({ key, icon: Icon, label, tone }) => (
        <span
          key={key}
          className={`inline-flex items-center gap-1 rounded-full font-semibold ${tone} ${big ? 'px-3 py-1.5 text-base' : 'px-2 py-0.5 text-xs'}`}
        >
          <Icon className={big ? 'size-5' : 'size-3.5'} aria-hidden /> {label}
        </span>
      ))}
    </div>
  )
}
