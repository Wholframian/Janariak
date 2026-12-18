import { useLayoutEffect, useRef, type RefObject } from 'react'

/**
 * Posiciones de cada elemento marcado con `data-flip`, compartidas entre contenedores: así un
 * artículo que pasa de «Pendientes» a «Recientes» (o al revés) vuela de un sitio al otro.
 */
const last = new Map<string, { x: number; y: number }>()
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

/**
 * Posición de diseño en la página: sin contar transformaciones (la animación de entrada de la
 * pantalla, otra FLIP en curso) ni el desplazamiento, que no son movimientos de verdad.
 */
function pos(el: HTMLElement) {
  let x = 0
  let y = 0
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) {
    x += e.offsetLeft
    y += e.offsetTop
  }
  return { x, y }
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Animación FLIP: cuando la lista cambia, cada elemento se desliza desde donde estaba a su
 * nuevo sitio y los nuevos aparecen con un pequeño «pop». No bloquea los toques.
 */
export function useFlip(ref: RefObject<HTMLElement | null>) {
  const mine = useRef(new Set<string>())
  const mounted = useRef(false)

  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const seen = new Set<string>()
    const anim = mounted.current && !reduced()
    root.querySelectorAll<HTMLElement>(':scope > [data-flip]').forEach((el) => {
      const key = el.dataset.flip!
      seen.add(key)
      const now = pos(el)
      const before = last.get(key)
      last.set(key, now)
      if (!anim) return
      if (!before) {
        el.animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)' })
        return
      }
      const dx = before.x - now.x
      const dy = before.y - now.y
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 340, easing: EASE })
    })
    // Lo que ya no está aquí se olvida después de que los demás contenedores lo hayan visto
    const gone = [...mine.current].filter((k) => !seen.has(k))
    if (gone.length) queueMicrotask(() => gone.forEach((k) => !document.querySelector(`[data-flip="${CSS.escape(k)}"]`) && last.delete(k)))
    mine.current.clear()
    seen.forEach((k) => mine.current.add(k))
    mounted.current = true
  })

  useLayoutEffect(() => {
    const keys = mine.current
    return () => keys.forEach((k) => last.delete(k))
  }, [])
}
