import { LoaderCircle } from 'lucide-react'

export function FullScreenSpinner() {
  return (
    <div className="flex h-full items-center justify-center text-brand-700" role="status" aria-label="Cargando">
      <LoaderCircle className="size-8 animate-spin" />
    </div>
  )
}
