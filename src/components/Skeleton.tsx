/** Bloque gris con brillo que recorre: ocupa el sitio del contenido mientras carga. */
export function Bone({ className = '' }: { className?: string }) {
  return <span className={`skeleton block rounded-xl ${className}`} aria-hidden />
}

type Variant = 'cards' | 'tiles' | 'list' | 'detail'

/**
 * Esqueleto de la pantalla mientras llegan los datos, con la misma forma que lo que va a
 * aparecer (en lugar de una rueda girando). Sale con un pequeño retraso: si los datos
 * llegan enseguida no se llega a ver.
 */
export function PageSkeleton({ variant = 'cards' }: { variant?: Variant }) {
  return (
    <div className="flex animate-[fade-in_200ms_ease-out_150ms_both] flex-col gap-4" role="status" aria-label="Cargando">
      <Bone className="h-8 w-48" />
      {variant === 'tiles' && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {Array.from({ length: 9 }, (_, i) => (
            <Bone key={i} className="aspect-square !rounded-2xl" />
          ))}
        </div>
      )}
      {variant === 'list' && (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Bone key={i} className="h-16 !rounded-2xl" />
          ))}
        </div>
      )}
      {variant === 'cards' && (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Bone key={i} className="h-32 !rounded-2xl" />
          ))}
        </div>
      )}
      {variant === 'detail' && (
        <>
          <Bone className="h-48 !rounded-2xl" />
          <Bone className="h-4 w-3/4" />
          <Bone className="h-4 w-2/3" />
          <Bone className="h-4 w-1/2" />
        </>
      )}
    </div>
  )
}
