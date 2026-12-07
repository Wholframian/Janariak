import { METHOD_ICON, METHOD_LABEL, type Method } from './api'

// Colores de cada forma de cocinar
const BADGE: Record<Method, string> = {
  cocina: '',
  thermomix: 'bg-violet-100 text-violet-800',
  horno: 'bg-orange-100 text-orange-800',
  airfryer: 'bg-sky-100 text-sky-800',
}
const TEXT: Record<Method, string> = { cocina: '', thermomix: 'text-violet-700', horno: 'text-orange-700', airfryer: 'text-sky-700' }

/** Etiqueta grande para la ficha de la receta. No se muestra para Cocina. */
export function MethodBadge({ method }: { method: Method }) {
  if (method === 'cocina') return null
  const Icon = METHOD_ICON[method]
  return (
    <span className={`inline-flex items-center gap-1 self-start rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${BADGE[method]}`}>
      <Icon className="size-3.5" aria-hidden /> {METHOD_LABEL[method]}
    </span>
  )
}

/** Etiqueta pequeña para listas. No se muestra para Cocina. */
export function MethodLabel({ method }: { method: Method }) {
  if (method === 'cocina') return null
  return <span className={`text-[11px] font-semibold uppercase tracking-wide ${TEXT[method]}`}>{METHOD_LABEL[method]}</span>
}
