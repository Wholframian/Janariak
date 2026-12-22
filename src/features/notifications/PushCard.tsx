import { useEffect, useState } from 'react'
import { Bell, BellOff, Share } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { disablePush, enablePush, getPushState, type PushState } from './push'
import { pushHealthKey, usePushHealth } from './usePushHealth'

/** Tarjeta para activar los avisos en este dispositivo. */
export function PushCard() {
  const userId = useAuth().session?.user.id
  const qc = useQueryClient()
  const health = usePushHealth()
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getPushState()
      .then(setState)
      .catch(() => setState('unsupported'))
    // Se vuelve a leer cuando la app los ha renovado sola o desde el aviso de arriba
  }, [health.data, health.dataUpdatedAt])

  const toggle = async () => {
    setBusy(true)
    setError(null)
    try {
      if (state === 'on') await disablePush()
      else if (userId) await enablePush(userId)
      qc.setQueryData([...pushHealthKey, userId], 'ok')
      setState(await getPushState())
    } catch (e) {
      setError((e as Error).message)
      setState(await getPushState().catch(() => 'unsupported' as const))
    } finally {
      setBusy(false)
    }
  }

  const on = state === 'on'
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
      <div className="flex items-start gap-3">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${on ? 'bg-brand-100 text-brand-800' : 'bg-stone-100 text-stone-500'}`}>
          {on ? <Bell className="size-5" /> : <BellOff className="size-5" />}
        </span>
        <div className="flex flex-1 flex-col gap-0.5">
          <h2 className="font-semibold">Avisos en este dispositivo</h2>
          <p className="text-sm text-stone-600">
            Te avisamos cuando alguien de tu hogar añade algo a una lista o lo compra, de los eventos nuevos del calendario y antes de cada cita que tenga aviso.
          </p>
        </div>
        {(state === 'on' || state === 'off') && (
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Avisos"
            onClick={toggle}
            disabled={busy}
            className={`relative mt-1 h-7 w-12 shrink-0 rounded-full transition disabled:opacity-60 ${on ? 'bg-brand-600' : 'bg-stone-300'}`}
          >
            <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${on ? 'left-[1.375rem]' : 'left-0.5'}`} />
          </button>
        )}
      </div>
      {state === 'needs-install' && (
        <p className="flex items-center gap-1.5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          En iPhone, primero añade Familia a la pantalla de inicio: pulsa <Share className="inline size-4" aria-label="Compartir" /> y luego
          «Añadir a pantalla de inicio». Ábrela desde ahí y vuelve aquí.
        </p>
      )}
      {state === 'denied' && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Los avisos están bloqueados para Familia. Actívalos en los ajustes del navegador o del móvil.
        </p>
      )}
      {state === 'unsupported' && <p className="text-sm text-stone-500">Este navegador no admite avisos.</p>}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
