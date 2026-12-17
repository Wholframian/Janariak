import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** Ocupa casi toda la pantalla (buscador) en lugar de ajustarse al contenido. */
  tall?: boolean
}

const OUT_MS = 220

/**
 * Hoja inferior en móvil (se cierra deslizándola hacia abajo); ventana centrada en tablet y ordenador.
 * Al cerrarse con la X, el fondo, Escape o el gesto, se anima antes de desaparecer.
 */
export function BottomSheet({ open, onClose, title, children, tall }: Props) {
  const [closing, setClosing] = useState(false)
  const [drag, setDrag] = useState(0)
  const [dragging, setDragging] = useState(false)
  const start = useRef<{ y: number; t: number } | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const close = useCallback(() => {
    if (timer.current !== undefined) return
    setClosing(true)
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      setClosing(false)
      setDrag(0)
      onClose()
    }, OUT_MS)
  }, [onClose])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  // iPhone: el teclado no encoge la pantalla y tapaba la parte de abajo de la hoja
  // (campos, botón Guardar). Se mide lo que tapa y la hoja se sube por encima.
  // La hoja ocupa exactamente la parte visible (encima del teclado), aunque iOS desplace la página.
  const [keyboard, setKeyboard] = useState({ top: 0, height: 0 })
  useEffect(() => {
    const vv = window.visualViewport
    if (!open || !vv) return
    const update = () => {
      const kb = window.innerHeight - vv.height > 80
      setKeyboard(kb ? { top: vv.offsetTop, height: vv.height } : { top: 0, height: 0 })
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, close])

  // Arrastrar desde la cabecera: si baja lo bastante (o rápido), se cierra; si no, vuelve a su sitio
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || (e.target as HTMLElement).closest('button')) return
    start.current = { y: e.clientY, t: performance.now() }
    setDragging(true)
    try {
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    } catch {
      // sin captura el gesto sigue funcionando mientras el dedo esté sobre la cabecera
    }
  }
  const onMove = (e: PointerEvent) => start.current && setDrag(Math.max(0, e.clientY - start.current.y))
  const onUp = (e: PointerEvent) => {
    if (!start.current) return
    const dy = e.clientY - start.current.y
    const speed = dy / Math.max(1, performance.now() - start.current.t)
    start.current = null
    setDragging(false)
    if (dy > 110 || (dy > 30 && speed > 0.6)) close()
    else setDrag(0)
  }

  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center md:items-center md:p-6"
      style={keyboard.height ? { top: keyboard.top, height: keyboard.height, bottom: 'auto' } : undefined}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="Cerrar"
        className={`absolute inset-0 bg-black/40 backdrop-blur-[2px] ${closing ? 'fade-out' : 'animate-fade-in'}`}
        style={drag ? { opacity: Math.max(0.2, 1 - drag / 400) } : undefined}
        onClick={close}
      />
      <div
        className={`relative flex w-full max-w-2xl flex-col rounded-t-3xl bg-white pb-[max(env(safe-area-inset-bottom),1rem)] shadow-2xl md:rounded-3xl md:pb-4 ${
          closing ? 'sheet-out' : 'animate-sheet-up md:animate-pop-in'
        } ${tall ? 'h-[88dvh] md:h-[80dvh]' : 'max-h-[88dvh] md:max-h-[80dvh]'}`}
        style={{
          ...(keyboard.height ? { maxHeight: keyboard.height - 8, ...(tall ? { height: keyboard.height - 8 } : {}), paddingBottom: '0.5rem' } : {}),
          ...(drag && !closing ? { transform: `translateY(${drag}px)` } : {}),
          ...(closing ? { '--drag': `${drag}px` } : {}),
          transition: dragging || closing ? 'none' : 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
        } as CSSProperties}
      >
        <div className="touch-none select-none md:touch-auto" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-stone-200 md:hidden" aria-hidden />
          <div className="flex items-center justify-between px-5 pb-2 pt-2 md:pt-4">
            <h2 className="text-lg font-bold">{title}</h2>
            <button type="button" onClick={close} className="rounded-full p-2 text-stone-500 transition hover:bg-stone-100 active:scale-95" aria-label="Cerrar">
              <X className="size-5" />
            </button>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-5">{children}</div>
      </div>
    </div>
  )
}
