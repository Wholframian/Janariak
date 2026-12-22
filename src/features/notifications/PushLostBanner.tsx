import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BellOff } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthProvider'
import { disablePush, enablePush } from './push'
import { pushHealthKey, usePushHealth } from './usePushHealth'

/** Aparece solo si estaban activados, se han perdido y la app no puede recuperarlos sola. */
export function PushLostBanner() {
  const userId = useAuth().session?.user.id
  const qc = useQueryClient()
  const health = usePushHealth()
  const done = () => qc.setQueryData([...pushHealthKey, userId], 'ok')
  const enable = useMutation({ mutationFn: () => enablePush(userId!), onSuccess: done })
  const dismiss = useMutation({ mutationFn: disablePush, onSettled: done })
  if (health.data !== 'lost' && health.data !== 'blocked') return null
  const blocked = health.data === 'blocked'

  const busy = enable.isPending || dismiss.isPending
  return (
    <div role="status" className="mx-auto mb-4 mt-1 flex w-full max-w-6xl flex-col gap-3 rounded-2xl bg-amber-50 p-4 text-amber-900 ring-1 ring-amber-200">
      <div className="flex items-start gap-3">
        <BellOff className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p className="text-sm">
          {blocked
            ? 'Este dispositivo está bloqueando los avisos de Familia. Permítelos en sus ajustes (Aplicaciones → Familia o tu navegador → Notificaciones) y vuelve a abrir la app.'
            : 'Los avisos de Familia se han desactivado en este dispositivo. Pulsa para volver a recibirlos.'}
        </p>
      </div>
      <div className="flex gap-2">
        {!blocked && (
          <button
            type="button"
            onClick={() => enable.mutate()}
            disabled={busy}
            className="rounded-full bg-brand-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            Reactivar avisos
          </button>
        )}
        <button type="button" onClick={() => dismiss.mutate()} disabled={busy} className="rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-60">
          Dejarlos apagados
        </button>
      </div>
      {enable.error && (
        <p role="alert" className="text-sm text-red-700">
          {enable.error.message}
        </p>
      )}
    </div>
  )
}
