import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Check, ChevronLeft, ChevronRight, Flame, Plus, Settings2, Star } from 'lucide-react'
import { FullScreenSpinner } from '@/components/FullScreenSpinner'
import { BottomSheet } from '@/components/BottomSheet'
import { useProfile } from '@/features/household/api'
import { Avatar } from '@/features/family/Avatar'
import { useFamily, useFamilyRealtime, type FamilyMember } from '@/features/family/api'
import { addDays, repeatLabel, streak, toDay, weekDays, type Day } from './recurrence'
import { choreIsDue, useChores, useCompletions, usePoints, useSaveChore, useToggleCompletion, type Chore, type Completion } from './api'
import { ChoreSheet } from './ChoreSheet'
import { useTypes, type ItemType } from '@/features/family/types'
import { TypesSheet } from '@/features/family/TypesSheet'
import { RewardsCard } from './RewardsCard'

const DAY_NAMES = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const QUICK: { title: string; emoji: string; points: number; type: string }[] = [
  { title: 'Hacer la cama', emoji: '🛏️', points: 5, type: 'Orden' },
  { title: 'Poner la mesa', emoji: '🍽️', points: 10, type: 'Cocina' },
  { title: 'Recoger los juguetes', emoji: '🧸', points: 5, type: 'Orden' },
  { title: 'Sacar la basura', emoji: '🗑️', points: 10, type: 'Limpieza' },
  { title: 'Fregar los platos', emoji: '🧽', points: 15, type: 'Cocina' },
  { title: 'Deberes', emoji: '📚', points: 10, type: 'Estudios' },
]

const longDate = (day: Day) =>
  new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${day}T12:00`))

export function ChoresPage() {
  const profile = useProfile()
  const hid = profile.data?.default_household_id ?? undefined
  const today = toDay(new Date())
  const family = useFamily(hid)
  const chores = useChores(hid)
  const completions = useCompletions(hid, today)
  const points = usePoints(hid)
  useFamilyRealtime(hid)

  const [day, setDay] = useState<Day>(today)
  const [view, setView] = useState<'dia' | 'semana'>('dia')
  const [person, setPerson] = useState<string | null>(null)
  const [editing, setEditing] = useState<Chore | 'new' | null>(null)
  const [askWho, setAskWho] = useState<{ chore: Chore; day: Day } | null>(null)
  const [cheer, setCheer] = useState<{ key: number; text: string } | null>(null)
  const types = useTypes('chore_types', hid)
  const [typeFilter, setTypeFilter] = useState<string | null>(null)
  const [showTypes, setShowTypes] = useState(false)
  const toggle = useToggleCompletion(hid, today)
  const quickAdd = useSaveChore(hid)

  const members = useMemo(() => family.data ?? [], [family.data])
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members])
  const typeList = useMemo(() => types.data ?? [], [types.data])
  const typesById = useMemo(() => new Map(typeList.map((t) => [t.id, t])), [typeList])
  const done = completions.data ?? []
  const week = weekDays(day)

  if (profile.isPending || family.isPending || chores.isPending) return <FullScreenSpinner />
  if (chores.error || family.error)
    return <p className="mt-8 text-center text-red-700">No se pudieron cargar las tareas: {(chores.error ?? family.error)?.message}</p>

  const visible = (chores.data ?? []).filter(
    (c) => (!person || !c.assignee_id || c.assignee_id === person) && (!typeFilter || c.type_id === typeFilter),
  )
  const doneOn = (chore: Chore, d: Day) => done.filter((c) => c.chore_id === chore.id && c.done_on === d)

  function mark(chore: Chore, d: Day) {
    const already = doneOn(chore, d)
    if (already.length) {
      already.forEach((c) => toggle.mutate({ chore, member_id: c.member_id, day: d, done: false }))
      return
    }
    const who = chore.assignee_id ?? person ?? (members.length === 1 ? members[0].id : null)
    if (!who) return setAskWho({ chore, day: d })
    complete(chore, d, who)
  }

  function complete(chore: Chore, d: Day, memberId: string) {
    toggle.mutate({ chore, member_id: memberId, day: d, done: true })
    const m = byId.get(memberId)
    setCheer({ key: Date.now(), text: `${m?.emoji ?? '⭐'} ¡Bien, ${m?.name ?? ''}! +${chore.points}` })
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Tareas</h1>
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="flex items-center gap-1.5 rounded-full bg-brand-700 px-4 py-2 font-semibold text-white shadow-sm transition active:scale-95"
        >
          <Plus className="size-5" /> Nueva
        </button>
      </div>

      <ScoreStrip members={members} completions={done} points={points.data ?? []} today={today} week={week} selected={person} onSelect={setPerson} />

      {!members.some((m) => m.is_child) && (
        <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
          ¿Hay niños en casa? Añádelos en <Link to="/hogar" className="font-semibold underline">Mi hogar</Link> para darles tareas y que sumen puntos. No necesitan cuenta.
        </p>
      )}

      {/* Semana */}
      <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-200">
        <div className="mb-2 flex items-center justify-between">
          <button type="button" onClick={() => setDay(addDays(day, -7))} className="rounded-full p-2 text-stone-500 hover:bg-stone-100" aria-label="Semana anterior">
            <ChevronLeft className="size-5" />
          </button>
          <div className="flex rounded-full bg-stone-100 p-1 text-sm font-semibold">
            {(['dia', 'semana'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`rounded-full px-4 py-1 transition ${view === v ? 'bg-white text-brand-800 shadow-sm' : 'text-stone-500'}`}
              >
                {v === 'dia' ? 'Día' : 'Semana'}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setDay(addDays(day, 7))} className="rounded-full p-2 text-stone-500 hover:bg-stone-100" aria-label="Semana siguiente">
            <ChevronRight className="size-5" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {week.map((d, i) => {
            const due = visible.filter((c) => choreIsDue(c, d, done))
            const n = due.filter((c) => doneOn(c, d).length).length
            const selected = view === 'dia' && d === day
            return (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDay(d)
                  setView('dia')
                }}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 transition ${
                  selected ? 'bg-brand-700 text-white' : d === today ? 'bg-brand-50 text-brand-800' : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <span className="text-[11px] font-semibold opacity-80">{DAY_NAMES[i]}</span>
                <span className="text-lg font-bold leading-none">{Number(d.slice(8))}</span>
                <span className={`text-[10px] ${selected ? 'text-white/80' : 'text-stone-400'}`}>
                  {due.length ? (n === due.length ? '✓' : `${n}/${due.length}`) : '·'}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        <button
          type="button"
          onClick={() => setTypeFilter(null)}
          className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${!typeFilter ? 'bg-stone-900 text-white' : 'bg-white text-stone-600 ring-1 ring-stone-200'}`}
        >
          Todos los tipos
        </button>
        {typeList.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTypeFilter(typeFilter === t.id ? null : t.id)}
            className="shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold transition"
            style={typeFilter === t.id ? { backgroundColor: t.color, color: '#fff' } : { backgroundColor: `${t.color}1f`, boxShadow: `inset 0 0 0 1.5px ${t.color}` }}
          >
            {t.emoji} {t.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowTypes(true)}
          className="flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-stone-600 ring-1 ring-stone-200"
        >
          <Settings2 className="size-4" /> Tipos
        </button>
      </div>

      {(chores.data ?? []).length === 0 ? (
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
          <p className="mb-3 font-semibold">Empieza con alguna de estas (diarias, para quien la haga):</p>
          <div className="flex flex-wrap gap-2">
            {QUICK.map((q) => (
              <button
                key={q.title}
                type="button"
                disabled={quickAdd.isPending}
                onClick={() =>
                  quickAdd.mutate({
                    draft: {
                      title: q.title,
                      emoji: q.emoji,
                      points: q.points,
                      type_id: typeList.find((t) => t.name === q.type)?.id ?? null,
                      assignee_id: null,
                      repeat_kind: 'daily',
                      weekdays: [],
                      every_n_days: null,
                      start_date: today,
                    },
                  })
                }
                className="rounded-full bg-stone-100 px-3 py-2 text-sm font-medium transition hover:bg-brand-50 active:scale-95"
              >
                {q.emoji} {q.title} <span className="text-stone-500">· {q.points}</span>
              </button>
            ))}
          </div>
        </div>
      ) : view === 'dia' ? (
        <DayList
          day={day}
          today={today}
          chores={visible.filter((c) => choreIsDue(c, day, done))}
          doneOn={doneOn}
          byId={byId}
          typesById={typesById}
          onMark={(c) => mark(c, day)}
          onEdit={setEditing}
        />
      ) : (
        <WeekTable week={week} today={today} chores={visible} completions={done} doneOn={doneOn} byId={byId} typesById={typesById} onMark={mark} onEdit={setEditing} />
      )}

      {hid && <RewardsCard householdId={hid} members={members} points={points.data ?? []} />}

      {editing && hid && <ChoreSheet householdId={hid} members={members} types={typeList} chore={editing === 'new' ? null : editing} defaultAssignee={person} defaultType={typeFilter} onClose={() => setEditing(null)} />}
      {showTypes && hid && <TypesSheet table="chore_types" householdId={hid} title="Tipos de tarea" onClose={() => setShowTypes(false)} />}

      <BottomSheet open={!!askWho} onClose={() => setAskWho(null)} title="¿Quién la ha hecho?">
        <div className="grid grid-cols-2 gap-2 pb-2 sm:grid-cols-3">
          {members.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                if (askWho) complete(askWho.chore, askWho.day, m.id)
                setAskWho(null)
              }}
              className="flex flex-col items-center gap-1 rounded-2xl p-3 ring-1 ring-stone-200 transition hover:bg-stone-50 active:scale-95"
            >
              <Avatar member={m} size="lg" />
              <span className="font-medium">{m.name}</span>
            </button>
          ))}
        </div>
      </BottomSheet>

      {cheer && (
        <div
          key={cheer.key}
          onAnimationEnd={() => setCheer(null)}
          className="cheer pointer-events-none fixed inset-x-0 bottom-24 z-50 mx-auto w-fit rounded-full bg-stone-900 px-5 py-3 font-semibold text-white shadow-xl md:bottom-10"
          role="status"
        >
          {cheer.text}
        </div>
      )}
    </section>
  )
}

function ScoreStrip({
  members,
  completions,
  points,
  today,
  week,
  selected,
  onSelect,
}: {
  members: FamilyMember[]
  completions: Completion[]
  points: { member_id: string; earned: number; spent: number }[]
  today: Day
  week: Day[]
  selected: string | null
  onSelect: (id: string | null) => void
}) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
      <button
        type="button"
        onClick={() => onSelect(null)}
        className={`flex shrink-0 items-center rounded-2xl px-4 font-semibold ring-1 transition ${!selected ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-stone-600 ring-stone-200'}`}
      >
        Todos
      </button>
      {members.map((m) => {
        const mine = completions.filter((c) => c.member_id === m.id)
        const p = points.find((x) => x.member_id === m.id)
        const balance = (p?.earned ?? 0) - (p?.spent ?? 0)
        const weekPts = mine.filter((c) => c.done_on >= week[0] && c.done_on <= week[6]).reduce((s, c) => s + c.points, 0)
        const racha = streak(
          mine.map((c) => c.done_on),
          today,
        )
        const active = selected === m.id
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => onSelect(active ? null : m.id)}
            className={`flex shrink-0 items-center gap-2 rounded-2xl bg-white py-2 pl-2 pr-3 text-left ring-1 transition active:scale-95 ${active ? 'ring-2' : 'ring-stone-200'}`}
            style={active ? { boxShadow: `inset 0 0 0 2px ${m.color}` } : undefined}
          >
            <Avatar member={m} />
            <span>
              <span className="block text-sm font-semibold">{m.name}</span>
              <span className="flex items-center gap-2 text-xs text-stone-500">
                <span className="flex items-center gap-0.5" title="Puntos para canjear">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" /> {balance}
                </span>
                {racha > 0 && (
                  <span className="flex items-center gap-0.5 text-orange-600" title={`${racha} días seguidos`}>
                    <Flame className="size-3.5" /> {racha}
                  </span>
                )}
                <span title="Puntos esta semana">+{weekPts} sem.</span>
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

function DoneButton({ done, color, onClick, size = 'lg' }: { done: boolean; color?: string; onClick: () => void; size?: 'lg' | 'sm' }) {
  const s = size === 'lg' ? 'size-11' : 'size-8'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={done ? 'Desmarcar' : '¡Hecho!'}
      aria-pressed={done}
      className={`flex ${s} shrink-0 items-center justify-center rounded-full transition active:scale-90 ${done ? 'text-white' : 'bg-white text-transparent ring-2 ring-stone-300 hover:text-stone-300'}`}
      style={done ? { backgroundColor: color ?? '#2e7d32' } : undefined}
    >
      <Check className={size === 'lg' ? 'size-6' : 'size-4'} strokeWidth={3} />
    </button>
  )
}

function DayList({
  day,
  today,
  chores,
  doneOn,
  byId,
  typesById,
  onMark,
  onEdit,
}: {
  day: Day
  today: Day
  chores: Chore[]
  doneOn: (c: Chore, d: Day) => Completion[]
  byId: Map<string, FamilyMember>
  typesById: Map<string, ItemType>
  onMark: (c: Chore) => void
  onEdit: (c: Chore) => void
}) {
  const pending = chores.filter((c) => !doneOn(c, day).length)
  const finished = chores.filter((c) => doneOn(c, day).length)
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-sm font-bold uppercase tracking-wide text-stone-500">
        {day === today ? 'Hoy' : longDate(day)}
        {chores.length > 0 && ` · ${finished.length} de ${chores.length}`}
      </h2>
      {chores.length === 0 && <p className="rounded-2xl bg-white p-4 text-center text-stone-500 ring-1 ring-stone-200">No hay tareas este día 🎉</p>}
      {chores.length > 0 && pending.length === 0 && (
        <p className="rounded-2xl bg-brand-50 p-3 text-center font-semibold text-brand-800">¡Todo hecho! 🎉</p>
      )}
      <ul className="grid gap-2 md:grid-cols-2">
        {[...pending, ...finished].map((c) => {
          const who = doneOn(c, day).map((x) => byId.get(x.member_id)).filter(Boolean) as FamilyMember[]
          const assignee = c.assignee_id ? byId.get(c.assignee_id) : null
          const isDone = who.length > 0
          const type = c.type_id ? typesById.get(c.type_id) : undefined
          return (
            <li
              key={c.id}
              className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-200 transition ${isDone ? 'opacity-70' : ''}`}
              style={type ? { borderLeft: `5px solid ${type.color}` } : undefined}
            >
              <button type="button" onClick={() => onEdit(c)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className="text-3xl" aria-hidden>
                  {c.emoji}
                </span>
                <span className="min-w-0">
                  <span className={`block truncate font-semibold ${isDone ? 'line-through decoration-2' : ''}`}>{c.title}</span>
                  {type && (
                    <span className="mb-0.5 inline-block rounded-full px-2 text-[11px] font-semibold" style={{ backgroundColor: `${type.color}22`, color: type.color }}>
                      {type.emoji} {type.name}
                    </span>
                  )}
                  <span className="flex items-center gap-1.5 text-xs text-stone-500">
                    <Star className="size-3.5 fill-amber-400 text-amber-400" /> {c.points} · {repeatLabel(c)}
                    {(isDone ? who[0] : assignee) && (
                      <>
                        {' · '}
                        <Avatar member={(isDone ? who[0] : assignee)!} size="sm" className="!size-5 !text-xs" />
                        {(isDone ? who[0] : assignee)!.name}
                      </>
                    )}
                  </span>
                </span>
              </button>
              <DoneButton done={isDone} color={who[0]?.color} onClick={() => onMark(c)} />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function WeekTable({
  week,
  today,
  chores,
  completions,
  doneOn,
  byId,
  typesById,
  onMark,
  onEdit,
}: {
  week: Day[]
  typesById: Map<string, ItemType>
  today: Day
  chores: Chore[]
  completions: Completion[]
  doneOn: (c: Chore, d: Day) => Completion[]
  byId: Map<string, FamilyMember>
  onMark: (c: Chore, d: Day) => void
  onEdit: (c: Chore) => void
}) {
  const rows = chores.filter((c) => week.some((d) => choreIsDue(c, d, completions)))
  return (
    <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-stone-500">
            <th className="sticky left-0 z-10 bg-white p-2 text-left font-semibold">Tarea</th>
            {week.map((d, i) => (
              <th key={d} className={`px-0.5 py-2 text-center text-xs font-semibold md:text-sm ${d === today ? 'text-brand-700' : ''}`}>
                <span className="block">{DAY_NAMES[i]}</span>
                <span className="block text-[11px] font-normal">{Number(d.slice(8))}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => {
            const assignee = c.assignee_id ? byId.get(c.assignee_id) : null
            const type = c.type_id ? typesById.get(c.type_id) : undefined
            return (
              <tr key={c.id} className="border-t border-stone-100">
                <td
                  className="sticky left-0 z-10 w-28 max-w-28 bg-white p-2 md:w-auto md:max-w-56"
                  style={type ? { boxShadow: `inset 4px 0 0 ${type.color}` } : undefined}
                >
                  <button type="button" onClick={() => onEdit(c)} className="flex items-center gap-2 text-left">
                    <span className="hidden text-xl sm:inline">{c.emoji}</span>
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-sm font-medium leading-tight">
                        <span className="sm:hidden">{c.emoji} </span>
                        {c.title}
                      </span>
                      <span className="block truncate text-xs text-stone-500">{assignee ? assignee.name : 'Cualquiera'}</span>
                    </span>
                  </button>
                </td>
                {week.map((d) => {
                  if (!choreIsDue(c, d, completions)) return <td key={d} className="px-0.5 py-2 text-center text-stone-300">·</td>
                  const who = doneOn(c, d)[0]
                  const m = who ? byId.get(who.member_id) : null
                  return (
                    <td key={d} className={`px-0.5 py-1.5 text-center ${d === today ? 'bg-brand-50/60' : ''}`}>
                      <span className="inline-flex">
                        {m ? (
                          <button type="button" onClick={() => onMark(c, d)} aria-label={`Hecho por ${m.name}; desmarcar`} className="transition active:scale-90">
                            <Avatar member={m} size="sm" />
                          </button>
                        ) : (
                          <DoneButton done={false} size="sm" onClick={() => onMark(c, d)} />
                        )}
                      </span>
                    </td>
                  )
                })}
              </tr>
            )
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={8} className="p-4 text-center text-stone-500">
                No hay tareas esta semana.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
