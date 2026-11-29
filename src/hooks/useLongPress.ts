import { useRef } from 'react'

/** Toque normal → onTap; mantener pulsado ~0,5 s → onLongPress (sin disparar el toque). */
export function useLongPress(onTap: () => void, onLongPress: () => void, delay = 500) {
  const timer = useRef<number | null>(null)
  const fired = useRef(false)
  const start = useRef<{ x: number; y: number } | null>(null)

  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
  }

  return {
    onPointerDown: (e: React.PointerEvent) => {
      fired.current = false
      start.current = { x: e.clientX, y: e.clientY }
      clear()
      timer.current = window.setTimeout(() => {
        fired.current = true
        onLongPress()
      }, delay)
    },
    onPointerMove: (e: React.PointerEvent) => {
      // Si el dedo se desplaza (scroll), no es una pulsación larga
      if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) clear()
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: () => {
      if (fired.current) return
      onTap()
    },
  }
}
