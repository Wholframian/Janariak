import { useState, type FormEvent } from 'react'
import { ChevronLeft, Pencil, Plus } from 'lucide-react'
import { BottomSheet } from '@/components/BottomSheet'
import { FAMILY_COLORS } from './api'
import { useArchiveType, useSaveType, useTypes, type ItemType, type TypeDraft, type TypeTable } from './types'

const COLORS = [...FAMILY_COLORS, '#475569', '#0EA5E9', '#84CC16', '#F43F5E']
const EMOJIS: Record<TypeTable, string[]> = {
  chore_types: ['🧹', '🍳', '🧸', '🧺', '🐶', '📚', '🪴', '🛒', '🚗', '🔧', '🗑️', '🛁', '🍽️', '💊', '🏷️'],
  event_types: ['💼', '🏫', '🩺', '⚽', '🏡', '🎂', '🎉', '✈️', '🌙', '🏥', '🎹', '🛒', '🚗', '💇', '📌'],
}

/** Ver, crear, cambiar y quitar tipos (nombre, emoji y color). */
export function TypesSheet({ table, householdId, title, onClose }: { table: TypeTable; householdId: string; title: string; onClose: () => void }) {
  const types = useTypes(table, householdId)
  const save = useSaveType(table, householdId)
  const archive = useArchiveType(table, householdId)
  const [editing, setEditing] = useState<ItemType | 'new' | null>(null)
  const [draft, setDraft] = useState<TypeDraft>({ name: '', emoji: EMOJIS[table][0], color: COLORS[0] })

  function open(t: ItemType | 'new') {
    setEditing(t)
    setDraft(t === 'new' ? { name: '', emoji: EMOJIS[table][0], color: COLORS[(types.data?.length ?? 0) % COLORS.length] } : { name: t.name, emoji: t.emoji, color: t.color })
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!draft.name.trim() || !editing) return
    save.mutate({ id: editing === 'new' ? undefined : editing.id, draft, position: types.data?.length }, { onSuccess: () => setEditing(null) })
  }

  return (
    <BottomSheet open onClose={onClose} title={editing ? (editing === 'new' ? 'Nuevo tipo' : 'Editar tipo') : title}>
      {!editing ? (
        <div className="flex flex-col gap-1 pb-2">
          {types.data?.map((t) => (
            <button key={t.id} type="button" onClick={() => open(t)} className="flex items-center gap-3 rounded-xl p-2 text-left hover:bg-stone-50">
              <span className="flex size-10 items-center justify-center rounded-xl text-xl" style={{ backgroundColor: `${t.color}26`, boxShadow: `inset 0 0 0 2px ${t.color}` }}>
                {t.emoji}
              </span>
              <span className="flex-1 font-medium">{t.name}</span>
              <span className="size-4 rounded-full" style={{ backgroundColor: t.color }} />
              <Pencil className="size-4 text-stone-400" />
            </button>
          ))}
          <button
            type="button"
            onClick={() => open('new')}
            className="mt-2 flex items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 py-3 font-semibold text-stone-600 hover:bg-stone-50"
          >
            <Plus className="size-5" /> Añadir tipo
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4 pb-2">
          <button type="button" onClick={() => setEditing(null)} className="flex items-center gap-1 self-start text-sm font-semibold text-stone-500">
            <ChevronLeft className="size-4" /> Todos los tipos
          </button>
          <div className="flex items-center gap-2">
            <span className="flex size-12 items-center justify-center rounded-xl text-2xl" style={{ backgroundColor: `${draft.color}26`, boxShadow: `inset 0 0 0 2px ${draft.color}` }}>
              {draft.emoji}
            </span>
            <input
              autoFocus
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="Nombre del tipo"
              maxLength={40}
              className="min-w-0 flex-1 rounded-xl border border-stone-300 px-3 py-2.5 text-lg outline-none focus:border-brand-500"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {EMOJIS[table].map((e) => (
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
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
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
          {save.error && <p className="text-sm text-red-700">No se pudo guardar: {save.error.message}</p>}
          <div className="flex gap-2">
            {editing !== 'new' && (
              <button
                type="button"
                onClick={() => confirm(`¿Quitar el tipo «${editing.name}»? Lo que lo use se queda sin tipo.`) && archive.mutate(editing.id, { onSuccess: () => setEditing(null) })}
                className="rounded-xl px-4 py-3 font-semibold text-red-700 hover:bg-red-50"
              >
                Quitar
              </button>
            )}
            <button type="submit" disabled={!draft.name.trim() || save.isPending} className="flex-1 rounded-xl bg-brand-700 py-3 font-semibold text-white disabled:opacity-60">
              Guardar
            </button>
          </div>
        </form>
      )}
    </BottomSheet>
  )
}

/** Fila de chips para elegir un tipo (o ninguno). */
export function TypePicker({ types, value, onChange }: { types: ItemType[]; value: string | null; onChange: (id: string | null) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => onChange(null)}
        className={`rounded-full px-3 py-1.5 text-sm font-medium transition active:scale-95 ${!value ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700'}`}
      >
        Sin tipo
      </button>
      {types.map((t) => {
        const on = value === t.id
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            className="rounded-full px-3 py-1.5 text-sm font-medium transition active:scale-95"
            style={on ? { backgroundColor: t.color, color: '#fff' } : { backgroundColor: `${t.color}1f`, color: '#1c1917', boxShadow: `inset 0 0 0 1.5px ${t.color}` }}
          >
            {t.emoji} {t.name}
          </button>
        )
      })}
    </div>
  )
}
