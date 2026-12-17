import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Copy, Share2, UserPlus } from 'lucide-react'
import { FullScreenSpinner } from '@/components/FullScreenSpinner'
import { appUrl } from '@/lib/supabase'
import { PushCard } from '@/features/notifications/PushCard'
import { FamilyCard } from '@/features/family/FamilyCard'
import { WidgetsCard } from './WidgetsCard'
import { createInvite, fetchHousehold, switchHousehold, useMyHouseholds, useProfile } from './api'

export function HouseholdPage() {
  const profile = useProfile()
  const householdId = profile.data?.default_household_id
  const household = useQuery({
    queryKey: ['household', householdId],
    queryFn: () => fetchHousehold(householdId!),
    enabled: !!householdId,
  })
  const qc = useQueryClient()
  const mine = useMyHouseholds(profile.data?.id)
  const change = useMutation({
    mutationFn: (id: string) => switchHousehold(profile.data!.id, id),
    onSuccess: () => qc.invalidateQueries(),
  })
  const [link, setLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const invite = useMutation({
    mutationFn: () => createInvite(householdId!),
    onSuccess: async (code) => {
      const url = `${appUrl()}invitacion/${code}`
      setLink(url)
      if (navigator.share) {
        await navigator
          .share({ title: 'Familia', text: 'Únete a nuestra familia en la app', url })
          .catch(() => undefined)
      }
    },
  })

  if (profile.isPending || household.isPending) return <FullScreenSpinner />
  if (profile.error || household.error)
    return <p className="mt-8 text-center text-red-700">No se pudo cargar el hogar.</p>

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-bold">🏠 {household.data.name}</h1>
      {(mine.data?.length ?? 0) > 1 && (
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-stone-500">Estás en varios hogares</h2>
          <p className="mb-3 text-sm text-stone-600">Elige cuál quieres ver en la app: calendario, comidas, compra y familia son los de ese hogar.</p>
          <div className="flex flex-wrap gap-2">
            {mine.data!.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => h.id !== householdId && change.mutate(h.id)}
                disabled={change.isPending}
                aria-pressed={h.id === householdId}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition active:scale-95 ${h.id === householdId ? 'bg-brand-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}`}
              >
                🏠 {h.name}
                {h.people && <span className="ml-1 font-normal opacity-75">· {h.people}</span>}
              </button>
            ))}
          </div>
          {change.error && <p className="mt-2 text-sm text-red-700">No se pudo cambiar: {change.error.message}</p>}
        </div>
      )}
      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-stone-500">Cuentas con acceso</h2>
        <ul className="flex flex-col gap-2">
          {household.data.household_members.map((m) => (
            <li key={m.user_id} className="flex items-center justify-between">
              <span>{m.profile?.display_name || 'Sin nombre'}</span>
              <span className="text-xs text-stone-500">{m.role === 'owner' ? 'Propietario' : 'Miembro'}</span>
            </li>
          ))}
        </ul>
      </div>

      {householdId && <FamilyCard householdId={householdId} />}

      <PushCard />

      <WidgetsCard />

      <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
        <p className="text-sm text-stone-600">
          Quien abra el enlace de invitación compartirá contigo las listas, la despensa, las recetas, el calendario y el plan de comidas del hogar. Caduca a los 7 días y
          sirve una sola vez.
        </p>
        <button
          type="button"
          onClick={() => invite.mutate()}
          disabled={invite.isPending}
          className="flex items-center justify-center gap-2 rounded-xl bg-brand-700 py-3 font-semibold text-white disabled:opacity-60"
        >
          {link ? <Share2 className="size-5" /> : <UserPlus className="size-5" />}
          {link ? 'Crear otra invitación' : 'Invitar a alguien'}
        </button>
        {link && (
          <div className="flex items-center gap-2 rounded-xl bg-stone-100 p-2">
            <code className="flex-1 truncate text-xs">{link}</code>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(link)
                setCopied(true)
              }}
              className="rounded-lg p-2 text-stone-600 hover:bg-stone-200"
              aria-label="Copiar enlace"
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </button>
          </div>
        )}
        {invite.error && <p className="text-sm text-red-700">No se pudo crear la invitación: {invite.error.message}</p>}
      </div>
    </section>
  )
}
