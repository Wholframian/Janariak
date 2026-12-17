import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { Download, LayoutGrid, Link2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'

const APK_URL = 'https://github.com/Wholframian/Janariak/releases/download/widgets-android/familia-widgets.apk'
const isAndroid = () => /android/i.test(navigator.userAgent)
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)

/** Widgets de la pantalla de inicio (Android): descargar la app de widgets y vincularla. */
export function WidgetsCard() {
  const [params] = useSearchParams()
  const ref = useRef<HTMLDivElement>(null)
  const [revoked, setRevoked] = useState<number | null>(null)

  useEffect(() => {
    if (params.get('widgets')) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [params])

  const link = useMutation({
    mutationFn: async () => {
      const device = navigator.userAgent.match(/\(([^)]+)\)/)?.[1]?.split(';').slice(-1)[0]?.trim() ?? 'Android'
      const { data, error } = await supabase.rpc('create_widget_token', { p_device: device })
      if (error) throw error
      return data as string
    },
    onSuccess: (token) => {
      window.location.href = `familia://vincular?token=${token}`
    },
  })
  const revoke = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('revoke_widget_tokens')
      if (error) throw error
      return data as number
    },
    onSuccess: setRevoked,
  })

  return (
    <div ref={ref} className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
          <LayoutGrid className="size-5" />
        </span>
        <div>
          <h2 className="font-semibold">Widgets en la pantalla de inicio</h2>
          <p className="text-sm text-stone-600">
            Calendario del mes, tareas de hoy, compra y agenda en la pantalla de inicio de Android. Desde los widgets puedes ver y añadir eventos, marcar tareas, tachar lo comprado y añadir a la lista.
          </p>
        </div>
      </div>
      {isIOS() ? (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          En iPhone, por ahora, los widgets no son posibles con una app web. Puedes usar Familia desde la pantalla de inicio como siempre.
        </p>
      ) : (
        <>
          <ol className="flex flex-col gap-2 text-sm">
            <li className="flex items-center gap-2">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-stone-100 font-bold">1</span>
              <a href={APK_URL} className="flex items-center gap-1.5 font-semibold text-brand-700 underline">
                <Download className="size-4" /> Descarga e instala la app de widgets
              </a>
            </li>
            <li className="flex items-center gap-2">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-stone-100 font-bold">2</span>
              <span>Vuelve aquí y pulsa «Vincular este móvil».</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-stone-100 font-bold">3</span>
              <span>Mantén pulsada la pantalla de inicio → Widgets → Familia.</span>
            </li>
          </ol>
          <button
            type="button"
            onClick={() => link.mutate()}
            disabled={link.isPending}
            className="flex items-center justify-center gap-2 rounded-xl bg-brand-700 py-3 font-semibold text-white disabled:opacity-60"
          >
            <Link2 className="size-5" /> Vincular este móvil
          </button>
          {!isAndroid() && <p className="text-xs text-stone-500">Hazlo desde el móvil Android donde tengas instalada la app de widgets.</p>}
          {link.error && <p className="text-sm text-red-700">No se pudo vincular: {link.error.message}</p>}
        </>
      )}
      <button type="button" onClick={() => revoke.mutate()} className="self-start text-xs font-semibold text-stone-500 underline">
        Quitar los widgets de todos mis móviles
      </button>
      {revoked !== null && <p className="text-xs text-stone-500">Hecho: {revoked} {revoked === 1 ? 'móvil desvinculado' : 'móviles desvinculados'}.</p>}
    </div>
  )
}
