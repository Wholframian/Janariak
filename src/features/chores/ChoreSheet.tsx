import { useState, type FormEvent } from 'react'
import { Star } from 'lucide-react'
import { BottomSheet } from '@/components/BottomSheet'
import { Avatar } from '@/features/family/Avatar'
import type { FamilyMember } from '@/features/family/api'
import type { ItemType } from '@/features/family/types'
import { TypePicker } from '@/features/family/TypesSheet'
import { toDay } from './recurrence'
import { useArchiveChore, useSaveChore, type Chore, type ChoreDraft } from './api'

const EMOJIS = ['🧹', '🛏️', '🍽️', '🧽', '🗑️', '🧺', '👕', '🧸', '📚', '🐶', '🐱', '🪴', '🚿', '🛒', '🍳', '🚗', '🦷', '🎹', '⚽', '🧼']
const WEEK = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const POINTS = [5, 10, 15, 20, 30, 50]
const REPEATS: { value: ChoreDraft['repeat_kind']; label: string }[] = [
  { value: 'daily', label: 'Cada día' },
  { value: 'weekly', label: 'Algunos días' },
  { value: 'every_n', label: 'Cada N días' },
  { value: 'once', label: 'Una vez' },
]

export function ChoreSheet({
  householdId,
  members,
  types,
  chore,
  defaultAssignee,
  defaultType,
  onClose,
}: {
  householdId: string
  members: FamilyMember[]
  types: ItemType[]
  defaultType: string | null
  chore: Chore | null
  defaultAssignee: string | null
  onClose: () => void
}) {
  const [d, setD] = useState<ChoreDraft>(
    chore
      ? {
          title: chore.title,
          emoji: chore.emoji,
          points: chore.points,
          assignee_id: chore.assignee_id,
          type_id: chore.type_id,
          repeat_kind: chore.repeat_kind,
          weekdays: chore.weekdays,
          every_n_days: chore.every_n_days,
          start_date: chore.start_date,
        }
      : { title: '', emoji: EMOJIS[0], points: 10, assignee_id: defaultAssignee, type_id: defaultType, repeat_kind: 'daily', weekdays: [1, 2, 3, 4, 5], every_n_days: 3, start_date: toDay(new Date()) },
  )
  const save = useSaveChore(householdId)
  const archive = useArchiveChore(householdId)
  const valid = d.title.trim() && (d.repeat_kind !== 'weekly' || d.weekdays.length > 0)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (valid) save.mutate({ id: chore?.id, draft: d }, { onSuccess: onClose })
  }

  const chip = (on: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-medium transition active:scale-95 ${on ? 'bg-brand-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}`

  return (
    <BottomSheet open onClose={onClose} title={chore ? 'Editar tarea' : 'Nueva tarea'}>
      <form onSubmit={submit} className="flex flex-col gap-4 pb-2">
        <div className="flex items-center gap-2">
          <span className="flex size-12 items-center justify-center rounded-xl bg-stone-100 text-3xl">{d.emoji}</span>
          <input
            autoFocus={!chore}
            value={d.title}
            onChange={(e) => setD({ ...d, title: e.target.value })}
            placeholder="Por ejemplo: poner la mesa"
            maxLength={80}
            className="min-w-0 flex-1 rounded-xl border border-stone-300 px-3 py-2.5 text-lg outline-none focus:border-brand-500"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setD({ ...d, emoji: e })}
              className={`size-10 rounded-xl text-xl transition active:scale-90 ${d.emoji === e ? 'bg-brand-100 ring-2 ring-brand-500' : 'hover:bg-stone-100'}`}
            >
              {e}
            </button>
          ))}
        </div>

        {types.length > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-stone-600">Tipo</p>
            <TypePicker types={types} value={d.type_id} onChange={(type_id) => setD({ ...d, type_id })} />
          </div>
        )}

        <div>
          <p className="mb-1.5 text-sm font-medium text-stone-600">¿A quién le toca?</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setD({ ...d, assignee_id: null })} className={chip(!d.assignee_id)}>
              Cualquiera
            </button>
            {members.map((m) => (
              <button key={m.id} type="button" onClick={() => setD({ ...d, assignee_id: m.id })} className={`${chip(d.assignee_id === m.id)} flex items-center gap-1.5 !pl-1.5`}>
                <Avatar member={m} size="sm" /> {m.name}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-stone-600">¿Cuándo?</p>
          <div className="flex flex-wrap gap-2">
            {REPEATS.map((r) => (
              <button key={r.value} type="button" onClick={() => setD({ ...d, repeat_kind: r.value })} className={chip(d.repeat_kind === r.value)}>
                {r.label}
              </button>
            ))}
          </div>
          {d.repeat_kind === 'weekly' && (
            <div className="mt-2 flex gap-1">
              {WEEK.map((name, i) => {
                const n = i + 1
                const on = d.weekdays.includes(n)
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setD({ ...d, weekdays: on ? d.weekdays.filter((x) => x !== n) : [...d.weekdays, n] })}
                    className={`size-10 rounded-full font-semibold transition active:scale-90 ${on ? 'bg-brand-700 text-white' : 'bg-stone-100 text-stone-600'}`}
                  >
                    {name}
                  </button>
                )
              })}
            </div>
          )}
          {d.repeat_kind === 'every_n' && (
            <label className="mt-2 flex items-center gap-2">
              Cada
              <input
                type="number"
                min={2}
                max={365}
                value={d.every_n_days ?? 3}
                onChange={(e) => setD({ ...d, every_n_days: Math.max(2, Math.min(365, Number(e.target.value) || 2)) })}
                className="w-20 rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-brand-500"
              />
              días
            </label>
          )}
          <label className="mt-2 flex items-center gap-2 text-sm text-stone-600">
            {d.repeat_kind === 'once' ? 'Para el' : 'Desde el'}
            <input
              type="date"
              value={d.start_date}
              onChange={(e) => e.target.value && setD({ ...d, start_date: e.target.value })}
              className="rounded-xl border border-stone-300 px-3 py-1.5 outline-none focus:border-brand-500"
            />
          </label>
        </div>

        <div>
          <p className="mb-1.5 flex items-center gap-1 text-sm font-medium text-stone-600">
            <Star className="size-4 fill-amber-400 text-amber-400" /> Puntos
          </p>
          <div className="flex flex-wrap gap-2">
            {POINTS.map((p) => (
              <button key={p} type="button" onClick={() => setD({ ...d, points: p })} className={chip(d.points === p)}>
                {p}
              </button>
            ))}
          </div>
        </div>

        {save.error && <p className="text-sm text-red-700">No se pudo guardar: {save.error.message}</p>}
        <div className="flex gap-2">
          {chore && (
            <button
              type="button"
              onClick={() => confirm('¿Borrar esta tarea? Los puntos ya ganados se mantienen.') && archive.mutate(chore.id, { onSuccess: onClose })}
              className="rounded-xl px-4 py-3 font-semibold text-red-700 hover:bg-red-50"
            >
              Borrar
            </button>
          )}
          <button type="submit" disabled={!valid || save.isPending} className="flex-1 rounded-xl bg-brand-700 py-3 font-semibold text-white disabled:opacity-60">
            Guardar
          </button>
        </div>
      </form>
    </BottomSheet>
  )
}
