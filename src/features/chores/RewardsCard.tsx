import { useState, type FormEvent } from 'react'
import { Gift, Plus, Star, Undo2 } from 'lucide-react'
import { BottomSheet } from '@/components/BottomSheet'
import { Avatar } from '@/features/family/Avatar'
import type { FamilyMember } from '@/features/family/api'
import { useArchiveReward, useRedeem, useRewards, useSaveReward, useUndoRedemption, type Points, type Reward } from './api'

const EMOJIS = ['🎁', '🍦', '🎬', '🎮', '📱', '🍕', '🛝', '🧁', '📖', '🎨', '🌙', '💶']

/** Recompensas que se canjean con los puntos de las tareas. */
export function RewardsCard({ householdId, members, points }: { householdId: string; members: FamilyMember[]; points: Points[] }) {
  const rewards = useRewards(householdId)
  const redeem = useRedeem(householdId)
  const undo = useUndoRedemption(householdId)
  const [editing, setEditing] = useState<Reward | 'new' | null>(null)
  const [redeeming, setRedeeming] = useState<Reward | null>(null)
  const balance = (id: string) => {
    const p = points.find((x) => x.member_id === id)
    return (p?.earned ?? 0) - (p?.spent ?? 0)
  }
  const byId = new Map(members.map((m) => [m.id, m]))

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-stone-500">
          <Gift className="size-4" /> Recompensas
        </h2>
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-800 transition hover:bg-brand-100 active:scale-95"
        >
          <Plus className="size-4" /> Añadir
        </button>
      </div>
      {rewards.data?.rewards.length === 0 && (
        <p className="text-sm text-stone-500">Pon metas que motiven: «50 puntos = elegir la peli del viernes», «200 puntos = plan especial»…</p>
      )}
      <ul className="grid gap-2 sm:grid-cols-2">
        {rewards.data?.rewards.map((r) => (
          <li key={r.id} className="flex items-center gap-3 rounded-xl bg-stone-50 p-2.5">
            <button type="button" onClick={() => setEditing(r)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <span className="text-2xl">{r.emoji}</span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{r.title}</span>
                <span className="flex items-center gap-1 text-xs text-stone-500">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" /> {r.cost}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setRedeeming(r)}
              className="rounded-full bg-amber-400 px-3 py-1.5 text-sm font-semibold text-amber-950 transition active:scale-95"
            >
              Canjear
            </button>
          </li>
        ))}
      </ul>
      {!!rewards.data?.redemptions.length && (
        <div className="mt-3 border-t border-stone-100 pt-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-400">Últimos canjes</p>
          <ul className="flex flex-col gap-1 text-sm">
            {rewards.data.redemptions.slice(0, 5).map((x) => {
              const m = byId.get(x.member_id)
              return (
                <li key={x.id} className="flex items-center gap-2">
                  {m && <Avatar member={m} size="sm" />}
                  <span className="flex-1 truncate">
                    {m?.name ?? 'Alguien'} · {x.title} <span className="text-stone-400">(−{x.cost})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => confirm('¿Deshacer este canje y devolver los puntos?') && undo.mutate(x.id)}
                    className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100"
                    aria-label="Deshacer canje"
                  >
                    <Undo2 className="size-4" />
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      <BottomSheet open={!!redeeming} onClose={() => setRedeeming(null)} title={redeeming ? `${redeeming.emoji} ${redeeming.title}` : ''}>
        <p className="mb-3 text-sm text-stone-600">¿Quién la canjea? Cuesta {redeeming?.cost} puntos.</p>
        <div className="grid grid-cols-2 gap-2 pb-2 sm:grid-cols-3">
          {members.map((m) => {
            const b = balance(m.id)
            const enough = !!redeeming && b >= redeeming.cost
            return (
              <button
                key={m.id}
                type="button"
                disabled={!enough || redeem.isPending}
                onClick={() => redeeming && redeem.mutate({ reward_id: redeeming.id, member_id: m.id }, { onSuccess: () => setRedeeming(null) })}
                className="flex flex-col items-center gap-1 rounded-2xl p-3 ring-1 ring-stone-200 transition hover:bg-stone-50 active:scale-95 disabled:opacity-40"
              >
                <Avatar member={m} size="lg" />
                <span className="font-medium">{m.name}</span>
                <span className="flex items-center gap-1 text-xs text-stone-500">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" /> {b}
                </span>
              </button>
            )
          })}
        </div>
        {redeem.error && <p className="pb-2 text-sm text-red-700">{redeem.error.message}</p>}
      </BottomSheet>

      {editing && <RewardSheet householdId={householdId} reward={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function RewardSheet({ householdId, reward, onClose }: { householdId: string; reward: Reward | null; onClose: () => void }) {
  const [title, setTitle] = useState(reward?.title ?? '')
  const [emoji, setEmoji] = useState(reward?.emoji ?? EMOJIS[0])
  const [cost, setCost] = useState(reward?.cost ?? 50)
  const save = useSaveReward(householdId)
  const archive = useArchiveReward(householdId)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (title.trim() && cost > 0) save.mutate({ id: reward?.id, title, emoji, cost }, { onSuccess: onClose })
  }

  return (
    <BottomSheet open onClose={onClose} title={reward ? 'Editar recompensa' : 'Nueva recompensa'}>
      <form onSubmit={submit} className="flex flex-col gap-4 pb-2">
        <input
          autoFocus={!reward}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Por ejemplo: elegir la peli"
          maxLength={80}
          className="rounded-xl border border-stone-300 px-3 py-2.5 text-lg outline-none focus:border-brand-500"
        />
        <div className="flex flex-wrap gap-1">
          {EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setEmoji(e)}
              className={`size-10 rounded-xl text-xl transition active:scale-90 ${emoji === e ? 'bg-brand-100 ring-2 ring-brand-500' : 'hover:bg-stone-100'}`}
            >
              {e}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2">
          <Star className="size-5 fill-amber-400 text-amber-400" /> Cuesta
          <input
            type="number"
            min={1}
            value={cost}
            onChange={(e) => setCost(Math.max(1, Number(e.target.value) || 1))}
            className="w-24 rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-brand-500"
          />
          puntos
        </label>
        {save.error && <p className="text-sm text-red-700">No se pudo guardar: {save.error.message}</p>}
        <div className="flex gap-2">
          {reward && (
            <button
              type="button"
              onClick={() => archive.mutate(reward.id, { onSuccess: onClose })}
              className="rounded-xl px-4 py-3 font-semibold text-red-700 hover:bg-red-50"
            >
              Borrar
            </button>
          )}
          <button type="submit" disabled={!title.trim() || save.isPending} className="flex-1 rounded-xl bg-brand-700 py-3 font-semibold text-white disabled:opacity-60">
            Guardar
          </button>
        </div>
      </form>
    </BottomSheet>
  )
}
