import { useRef, type ReactNode } from 'react'
import { useFlip } from '@/hooks/useFlip'

/** Cuadrícula cuyos elementos (con `data-flip`) se deslizan a su nuevo sitio al cambiar. */
export function FlipGrid({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useFlip(ref)
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
