import { useState, type FormEvent } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { BottomSheet } from '@/components/BottomSheet'
import { Avatar } from './Avatar'
import {
  FAMILY_COLORS,
  FAMILY_EMOJIS,
  useArchiveFamilyMember,
  useFamily,
  useSaveFamilyMember,
  type FamilyDraft,
  type FamilyMember,
} from './api'

const EMPTY: FamilyDraft = { name: '', emoji: '🧒', color: FAMILY_COLORS[1], is_child: true }

/** Personas de la familia: con cuenta (adultos) o sin ella (niños). */
export function FamilyCard({ householdId }: { householdId: string }) {
  const family = useFamily(householdId)
  const [editing, setEditing] = useState<FamilyMember | 'new' | null>(null)

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wide text-stone-500">Familia</h2>
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-800 transition hover:bg-brand-100 active:scale-95"
        >
          <Plus className="size-4" /> Añadir
        </button>
      </div>
      {family.isPending ? (
        <p className="text-sm text-stone-500">Cargando…</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {family.data?.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => setEditing(m)}
                className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-stone-50"
              >
                <Avatar member={m} />
                <span className="flex-1">
                  <span className="block font-medium">{m.name}</span>
                  <span className="block text-xs text-stone-500">
                    {m.user_id ? 'Tiene cuenta' : m.is_child ? 'Niño/a, sin cuenta' : 'Sin cuenta'}
                  </span>
                </span>
                <Pencil className="size-4 text-stone-400" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-stone-500">
        Los niños no necesitan cuenta: marcan sus tareas desde el móvil de un adulto o desde una tablet de casa.
      </p>
      {editing && (
        <MemberSheet
          householdId={householdId}
          member={editing === 'new' ? null : editing}
          nextPosition={family.data?.length ?? 0}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

function MemberSheet({ householdId, member, nextPosition, onClose }: { householdId: string; member: FamilyMember | null; nextPosition: number; onClose: () => void }) {
  const [draft, setDraft] = useState<FamilyDraft>(
    member ? { name: member.name, emoji: member.emoji, color: member.color, is_child: member.is_child } : { ...EMPTY, color: FAMILY_COLORS[nextPosition % FAMILY_COLORS.length] },
  )
  const save = useSaveFamilyMember(householdId)
  const archive = useArchiveFamilyMember(householdId)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!draft.name.trim()) return
    save.mutate({ id: member?.id, draft, position: nextPosition }, { onSuccess: onClose })
  }

  return (
    <BottomSheet open onClose={onClose} title={member ? 'Editar persona' : 'Nueva persona'}>
      <form onSubmit={submit} className="flex flex-col gap-4 pb-2">
        <div className="flex items-center gap-3">
          <Avatar member={draft} size="lg" />
          <input
            autoFocus={!member}
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="Nombre"
            maxLength={40}
            className="min-w-0 flex-1 rounded-xl border border-stone-300 px-3 py-2.5 text-lg outline-none focus:border-brand-500"
          />
        </div>
        <div>
          <p className="mb-1 text-sm font-medium text-stone-600">Emoji</p>
          <div className="flex flex-wrap gap-1">
            {FAMILY_EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setDraft({ ...draft, emoji: e })}
                className={`size-10 rounded-xl text-xl transition active:scale-90 ${draft.emoji === e ? 'bg-brand-100 ring-2 ring-brand-500' : 'hover:bg-stone-100'}`}
              >
                {e}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1 text-sm font-medium text-stone-600">Color</p>
          <div className="flex flex-wrap gap-2">
            {FAMILY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => setDraft({ ...draft, color: c })}
                className={`size-9 rounded-full transition active:scale-90 ${draft.color === c ? 'ring-2 ring-stone-900 ring-offset-2' : ''}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
        <label className="flex items-center gap-3 rounded-xl bg-stone-50 p-3">
          <input type="checkbox" checked={draft.is_child} onChange={(e) => setDraft({ ...draft, is_child: e.target.checked })} className="size-5 accent-brand-600" />
          <span>Es un niño o niña</span>
        </label>
        {save.error && <p className="text-sm text-red-700">No se pudo guardar: {save.error.message}</p>}
        <div className="flex gap-2">
          {member && !member.user_id && (
            <button
              type="button"
              onClick={() => confirm(`¿Quitar a ${member.name} de la familia?`) && archive.mutate(member.id, { onSuccess: onClose })}
              className="rounded-xl px-4 py-3 font-semibold text-red-700 hover:bg-red-50"
            >
              Quitar
            </button>
          )}
          <button
            type="submit"
            disabled={save.isPending || !draft.name.trim()}
            className="flex-1 rounded-xl bg-brand-700 py-3 font-semibold text-white disabled:opacity-60"
          >
            Guardar
          </button>
        </div>
      </form>
    </BottomSheet>
  )
}
