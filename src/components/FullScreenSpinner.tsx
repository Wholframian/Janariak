import { LoaderCircle } from 'lucide-react'

export function FullScreenSpinner() {
  return (
    <div className="flex h-full min-h-48 animate-[fade-in_200ms_ease-out_250ms_both] items-center justify-center text-brand-700" role="status" aria-label="Cargando">
      <LoaderCircle className="size-8 animate-spin" />
    </div>
  )
}
