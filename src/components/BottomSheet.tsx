import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** Ocupa casi toda la pantalla (buscador) en lugar de ajustarse al contenido. */
  tall?: boolean
}

/** Hoja inferior en móvil; ventana centrada en tablet y ordenador. */
export function BottomSheet({ open, onClose, title, children, tall }: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Cerrar" className="absolute inset-0 animate-fade-in bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={`relative flex w-full max-w-2xl animate-sheet-up flex-col rounded-t-3xl bg-white pb-[max(env(safe-area-inset-bottom),1rem)] shadow-2xl md:animate-pop-in md:rounded-3xl md:pb-4 ${
          tall ? 'h-[88dvh] md:h-[80dvh]' : 'max-h-[88dvh] md:max-h-[80dvh]'
        }`}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-stone-200 md:hidden" aria-hidden />
        <div className="flex items-center justify-between px-5 pb-2 pt-2 md:pt-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-stone-500 transition hover:bg-stone-100 active:scale-95" aria-label="Cerrar">
            <X className="size-5" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-5">{children}</div>
      </div>
    </div>
  )
}
