import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { Check, Copy, Download, LayoutGrid, Link2, Smartphone } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { iphoneWidgetScript, type WidgetOpen } from './iphoneWidget'

const SCRIPTABLE_URL = 'https://apps.apple.com/app/scriptable/id1405459188'
const APK_URL = 'https://github.com/Wholframian/Janariak/releases/download/widgets-android/familia-widgets.apk'
const isAndroid = () => /android/i.test(navigator.userAgent)
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)

/** Widgets de la pantalla de inicio: app de widgets en Android y Scriptable en iPhone. */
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
            Calendario del mes, compra y agenda en la pantalla de inicio. En Android, desde los widgets también puedes añadir eventos, tachar lo comprado y añadir a la lista.
          </p>
        </div>
      </div>
      {isIOS() ? (
        <IphoneWidgets />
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
          <details className="rounded-xl bg-stone-50 p-3 text-sm">
            <summary className="cursor-pointer font-semibold text-stone-700">¿Y en iPhone?</summary>
            <div className="mt-2">
              <IphoneWidgets />
            </div>
          </details>
        </>
      )}
      <button type="button" onClick={() => revoke.mutate()} className="self-start text-xs font-semibold text-stone-500 underline">
        Quitar los widgets de todos mis móviles
      </button>
      {revoked !== null && <p className="text-xs text-stone-500">Hecho: {revoked} {revoked === 1 ? 'móvil desvinculado' : 'móviles desvinculados'}.</p>}
    </div>
  )
}

const step = 'flex size-6 shrink-0 items-center justify-center rounded-full bg-stone-100 font-bold'

/** iPhone: el widget lo dibuja la app gratuita Scriptable con un código que lleva el token de este iPhone. */
function IphoneWidgets() {
  const [token, setToken] = useState<string | null>(null)
  const [openWith, setOpenWith] = useState<WidgetOpen>('atajo')
  const [copied, setCopied] = useState(false)
  const make = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('create_widget_token', { p_device: 'iPhone' })
      if (error) throw error
      return data as string
    },
    onSuccess: setToken,
  })
  const code = token
    ? iphoneWidgetScript(token, import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, `${location.origin}${import.meta.env.BASE_URL}`, openWith)
    : null
  const choose = (o: WidgetOpen) => {
    setOpenWith(o)
    setCopied(false)
  }
  const copy = async () => {
    if (!code) return
    await navigator.clipboard.writeText(code)
    setCopied(true)
  }

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-2 text-sm">
        <li className="flex items-center gap-2">
          <span className={step}>1</span>
          <a href={SCRIPTABLE_URL} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 font-semibold text-brand-700 underline">
            <Smartphone className="size-4" /> Instala Scriptable (gratis, App Store)
          </a>
        </li>
        <li className="flex items-center gap-2">
          <span className={step}>2</span>
          <span>Copia el código de tu widget con el botón de abajo.</span>
        </li>
        <li className="flex items-center gap-2">
          <span className={step}>3</span>
          <span>En Scriptable pulsa «+», pega el código y llámalo «Familia».</span>
        </li>
        <li className="flex items-start gap-2">
          <span className={step}>4</span>
          <span>
            Mantén pulsada la pantalla de inicio → «+» → Scriptable → elige el tamaño. Luego mantén pulsado el widget → Editar widget: en Script elige «Familia» y en Parameter escribe{' '}
            <b>agenda</b>, <b>calendario</b> o <b>compra</b>.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className={step}>5</span>
          <span className="flex flex-col gap-2">
            <span>Al tocar el widget, abrir:</span>
            <span className="flex flex-wrap gap-1.5">
              {(
                [
                  ['atajo', 'La app (con Atajos)'],
                  ['app', 'La app (directo)'],
                  ['safari', 'Safari'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => choose(k)}
                  aria-pressed={openWith === k}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${openWith === k ? 'bg-brand-700 text-white' : 'bg-stone-100 text-stone-700'}`}
                >
                  {label}
                </button>
              ))}
            </span>
            {openWith === 'atajo' && (
              <span className="rounded-xl bg-stone-50 p-3 text-xs text-stone-600 ring-1 ring-stone-200">
                Una sola vez: abre la app <b>Atajos</b> → «+» → <b>Añadir acción</b> → busca <b>Abrir app</b> → toca «App» y elige <b>Familia</b> (la que
                instalaste desde Safari). Llama al atajo exactamente <b>Familia</b>. Así, al tocar el widget se abre la app instalada, no Safari.
              </span>
            )}
            {openWith === 'app' && (
              <span className="text-xs text-stone-500">Abre la app instalada sin Atajos. Si en tu iPhone no hace nada o abre Safari, usa «La app (con Atajos)».</span>
            )}
          </span>
        </li>
      </ol>
      {code ? (
        <button type="button" onClick={copy} className="flex items-center justify-center gap-2 rounded-xl bg-brand-700 py-3 font-semibold text-white">
          {copied ? <Check className="size-5" /> : <Copy className="size-5" />} {copied ? 'Copiado: pégalo en Scriptable' : 'Copiar código del widget'}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => make.mutate()}
          disabled={make.isPending}
          className="flex items-center justify-center gap-2 rounded-xl bg-brand-700 py-3 font-semibold text-white disabled:opacity-60"
        >
          <Link2 className="size-5" /> Preparar el código para este iPhone
        </button>
      )}
      {make.error && <p className="text-sm text-red-700">No se pudo preparar: {make.error.message}</p>}
      <p className="text-xs text-stone-500">
        En iPhone el widget muestra la información y al tocarlo abre la app Familia instalada en la pantalla de inicio (si ya tenías el widget, copia el código otra vez y sustitúyelo en Scriptable). Para añadir o tachar se hace desde la app. Se actualiza solo cada pocos minutos. El código es personal: no lo compartas.
      </p>
    </div>
  )
}
