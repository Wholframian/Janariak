import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { Check, Copy, Download, LayoutGrid, Link2, Smartphone } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { iphoneWidgetScript, type WidgetOpen } from './iphoneWidget'

const SCRIPTABLE_URL = 'https://apps.apple.com/app/scriptable/id1405459188'
const APK_URL = 'https://github.com/Wholframian/Janariak/releases/download/widgets-android/familia-widgets.apk'
const ANDROID_PACKAGE = 'io.github.wholframian.familia'
const isAndroid = () => /android/i.test(navigator.userAgent)
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

type Phone = 'android' | 'iphone'

/** Widgets de la pantalla de inicio: app de widgets en Android y Scriptable en iPhone, con el paso a paso de cada uno. */
export function WidgetsCard() {
  const [params] = useSearchParams()
  const ref = useRef<HTMLDivElement>(null)
  const [phone, setPhone] = useState<Phone>(isIOS() ? 'iphone' : 'android')
  const [revoked, setRevoked] = useState<number | null>(null)

  useEffect(() => {
    if (params.get('widgets')) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [params])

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
            Calendario del mes, compra y agenda a la vista sin abrir la app. Cada persona los instala en su propio móvil y con su propia cuenta.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 p-1 text-sm font-semibold" role="tablist">
        {(
          [
            ['android', '🤖 Android'],
            ['iphone', '📱 iPhone'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={phone === k}
            onClick={() => setPhone(k)}
            className={`rounded-xl py-2 transition ${phone === k ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {phone === 'android' ? <AndroidWidgets /> : <IphoneWidgets />}

      <button type="button" onClick={() => revoke.mutate()} className="self-start text-xs font-semibold text-stone-500 underline">
        Quitar los widgets de todos mis móviles
      </button>
      {revoked !== null && <p className="text-xs text-stone-500">Hecho: {revoked} {revoked === 1 ? 'móvil desvinculado' : 'móviles desvinculados'}.</p>}
    </div>
  )
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <span className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-bold">{n}</span>
      <span className="min-w-0 flex-1">{children}</span>
    </li>
  )
}

function Help({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="rounded-xl bg-stone-50 p-3 text-sm ring-1 ring-stone-200">
      <summary className="cursor-pointer font-semibold text-stone-700">{title}</summary>
      <div className="mt-2 flex flex-col gap-1.5 text-stone-600">{children}</div>
    </details>
  )
}

/** Android: app de widgets propia (APK) que se vincula con un token de este móvil. */
function AndroidWidgets() {
  const link = useMutation({
    mutationFn: async () => {
      const device = navigator.userAgent.match(/\(([^)]+)\)/)?.[1]?.split(';').slice(-1)[0]?.trim() ?? 'Android'
      const { data, error } = await supabase.rpc('create_widget_token', { p_device: device })
      if (error) throw error
      return data as string
    },
    onSuccess: (token) => {
      // Enlace de Android: abre la app de widgets; si no está instalada, descarga la APK
      window.location.href =
        `intent://vincular?token=${token}#Intent;scheme=familia;package=${ANDROID_PACKAGE};` +
        `S.browser_fallback_url=${encodeURIComponent(APK_URL)};end`
    },
  })

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-2.5 text-sm">
        <Step n={1}>
          <a href={APK_URL} className="inline-flex items-center gap-1.5 font-semibold text-brand-700 underline">
            <Download className="size-4" /> Descarga la app de widgets (familia-widgets.apk)
          </a>
          <span className="block text-xs text-stone-500">
            Ábrela al terminar la descarga e instálala. Si Android lo pide, permite «Instalar apps desconocidas» para Chrome. Si ya la tenías, se instala encima.
          </span>
        </Step>
        <Step n={2}>
          Vuelve a esta pantalla (Mi hogar → Widgets) y pulsa <b>Vincular este móvil</b>. Se abre la app de widgets y debe poner «✅ Widgets vinculados».
        </Step>
        <Step n={3}>
          Mantén pulsado un hueco de la pantalla de inicio → <b>Widgets</b> → <b>Familia</b>, y arrastra <b>Calendario</b>, <b>Compra</b> o <b>Agenda</b>. Mantenlo pulsado para cambiarle el tamaño.
        </Step>
        <Step n={4}>
          Uso: en el calendario, ‹ › cambia de mes, tocar un día muestra lo que hay y deja añadir, «+» añade un evento y el nombre del mes abre Familia. En Compra, toca un artículo para tacharlo y «+» para añadir.
        </Step>
      </ol>
      <button
        type="button"
        onClick={() => link.mutate()}
        disabled={link.isPending}
        className="flex items-center justify-center gap-2 rounded-xl bg-brand-700 py-3 font-semibold text-white disabled:opacity-60"
      >
        <Link2 className="size-5" /> Vincular este móvil
      </button>
      {!isAndroid() && <p className="text-xs text-stone-500">Hazlo desde el móvil Android, con la app de widgets ya instalada.</p>}
      {link.error && <p className="text-sm text-red-700">No se pudo vincular: {link.error.message}</p>}
      <Help title="¿No funciona?">
        <p>
          <b>Pone «Abre la app Familia para vincular» o «Widget no válido»:</b> repite el paso 2 desde este móvil y con tu cuenta. Cada móvil se vincula por separado.
        </p>
        <p>
          <b>Sale vacío o con datos de otro hogar:</b> arriba en Mi hogar, elige vuestro hogar compartido y toca ↻ en el widget.
        </p>
        <p>
          <b>Al pulsar «Vincular» no pasa nada:</b> abre la app «Familia · widgets» y pulsa «Vincular con mi cuenta».
        </p>
        <p>
          <b>Se queda en «Sin conexión»:</b> comprueba internet y toca ↻. Si el móvil ahorra batería con la app de widgets, quítale la restricción.
        </p>
      </Help>
    </div>
  )
}

const OPEN_OPTIONS: [WidgetOpen, string, string][] = [
  ['app', 'App instalada', 'Abre Familia desde el icono de tu pantalla de inicio. Apple no lo garantiza en todos los iPhone: pruébalo.'],
  ['scriptable', 'Dentro de Scriptable', 'Abre Familia a pantalla completa dentro de Scriptable. Funciona siempre; la primera vez inicia sesión ahí.'],
  ['safari', 'Safari', 'Abre la web en Safari.'],
]

/** iPhone: el widget lo dibuja la app gratuita Scriptable con un código que lleva el token de este iPhone. */
function IphoneWidgets() {
  const [token, setToken] = useState<string | null>(null)
  const [openWith, setOpenWith] = useState<WidgetOpen>('app')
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
      <ol className="flex flex-col gap-2.5 text-sm">
        <Step n={1}>
          Instala Familia en la pantalla de inicio si aún no lo está: en <b>Safari</b> abre la web → botón <b>Compartir</b> → <b>Añadir a pantalla de inicio</b>{' '}
          (con «Abrir como app web» activado). Entra con tu cuenta.
        </Step>
        <Step n={2}>
          <a href={SCRIPTABLE_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-brand-700 underline">
            <Smartphone className="size-4" /> Instala Scriptable (gratis, App Store)
          </a>
        </Step>
        <Step n={3}>
          <span className="flex flex-col gap-2">
            <span>Elige qué se abre al tocar el widget:</span>
            <span className="flex flex-wrap gap-1.5">
              {OPEN_OPTIONS.map(([k, label]) => (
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
            <span className="text-xs text-stone-500">{OPEN_OPTIONS.find(([k]) => k === openWith)![2]}</span>
          </span>
        </Step>
        <Step n={4}>Pulsa el botón de abajo para preparar y copiar el código de tu widget (es personal: no lo compartas).</Step>
        <Step n={5}>
          Abre <b>Scriptable</b> → «+» arriba a la derecha → pega el código → toca el título de arriba y llámalo <b>Familia</b> → «Hecho».
        </Step>
        <Step n={6}>
          Mantén pulsada la pantalla de inicio → «Editar» → <b>Añadir widget</b> → <b>Scriptable</b> → elige el tamaño (el grande para el calendario) → «Añadir widget».
        </Step>
        <Step n={7}>
          Mantén pulsado el widget → <b>Editar widget</b>: en <b>Script</b> elige «Familia» y en <b>Parameter</b> escribe <b>calendario</b>,{' '}
          <b>agenda</b> o <b>compra</b>.
        </Step>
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
      <Help title="¿No funciona?">
        <p>
          <b>Al tocar el widget sale «dirección no válida» o no se abre nada:</b> tu iPhone no deja abrir la app instalada desde un widget. Elige «Dentro de Scriptable» en el paso 3, copia
          el código otra vez y sustitúyelo en Scriptable.
        </p>
        <p>
          <b>Sale «Widget no válido»:</b> el código es de otra cuenta o se desvinculó. Prepara uno nuevo desde este iPhone y con tu cuenta.
        </p>
        <p>
          <b>Sale vacío o con datos de otro hogar:</b> arriba en Mi hogar, elige vuestro hogar compartido.
        </p>
        <p>En iPhone el widget solo muestra la información (Apple no deja tachar ni añadir desde él) y se actualiza solo cada pocos minutos.</p>
      </Help>
    </div>
  )
}
