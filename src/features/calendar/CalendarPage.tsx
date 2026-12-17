import { useCallback, useMemo, useRef, useState, type FormEvent } from 'react'
import { Bell, Check, ChevronLeft, ChevronRight, MapPin, Plus, Repeat, Settings2 } from 'lucide-react'
import { BottomSheet } from '@/components/BottomSheet'
import { FullScreenSpinner } from '@/components/FullScreenSpinner'
import { useProfile } from '@/features/household/api'
import { Avatar } from '@/features/family/Avatar'
import { useFamily, type FamilyMember } from '@/features/family/api'
import { isoWeekday, toDay, type Day } from '@/features/chores/recurrence'
import { choreIsDue, useChores, useCompletions, type Chore, type Completion } from '@/features/chores/api'
import { useTypes, type ItemType } from '@/features/family/types'
import { TypePicker, TypesSheet } from '@/features/family/TypesSheet'
import { fitWeek, layoutWeek, monthGrid, occursOn, REPEAT_LABEL, type EventRepeat } from './recurrence'
import { byTime, eventColor, REMINDERS, useDeleteEvent, useEvents, useEventsRealtime, useSaveEvent, type EventDraft, type FamilyEvent } from './api'

const WEEK = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const EMOJIS = ['', '🎂', '🩺', '🦷', '⚽', '🎹', '🏊', '🏫', '✈️', '🎉', '👵', '🍽️', '💼', '🐶', '🚗', '💇']
const fmt = (d: Day, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', o).format(new Date(`${d}T12:00`))
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Texto blanco u oscuro según lo claro que sea el color de fondo. */
const inkOn = (hex: string) => {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16)
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return lum > 0.68 ? '#1c1917' : '#fff'
}

/** Lo que se pinta en la rejilla del mes: eventos y, si se quiere, un resumen de tareas por día. */
type Cell = FamilyEvent | { id: string; title: string; chores: number; start_date: Day; end_date: null; repeat_kind: 'none'; repeat_until: null; start_time: string; member_ids: string[]; type_id: null }

const HEAD = 22 // alto del número del día
const LANE = 17 // alto de cada fila de eventos

export function CalendarPage() {
  const profile = useProfile()
  const hid = profile.data?.default_household_id ?? undefined
  const today = toDay(new Date())
  const [month, setMonth] = useState<Day>(today)
  const [day, setDay] = useState<Day | null>(null)
  const [person, setPerson] = useState<string | null>(null)
  const [editing, setEditing] = useState<FamilyEvent | 'new' | null>(null)
  const grid = monthGrid(month)
  const weeks = Array.from({ length: grid.length / 7 }, (_, i) => grid.slice(i * 7, i * 7 + 7))
  const family = useFamily(hid)
  const events = useEvents(hid, grid[0], grid[grid.length - 1])
  const types = useTypes('event_types', hid)
  const choreTypes = useTypes('chore_types', hid)
  const chores = useChores(hid)
  const completions = useCompletions(hid, today)
  useEventsRealtime(hid)
  const [typeFilter, setTypeFilter] = useState<string | null>(null)
  const [showTypes, setShowTypes] = useState(false)
  const [showChores, setShowChores] = useState(false)
  const [gridH, setGridH] = useState(0)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const observer = useRef<ResizeObserver | null>(null)
  const measure = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect()
    if (!el) return
    observer.current = new ResizeObserver(([entry]) => setGridH(entry.contentRect.height))
    observer.current.observe(el)
  }, [])

  const members = useMemo(() => family.data ?? [], [family.data])
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members])
  const typeList = useMemo(() => types.data ?? [], [types.data])
  const typesById = useMemo(() => new Map(typeList.map((t) => [t.id, t])), [typeList])
  const choreTypesById = useMemo(() => new Map((choreTypes.data ?? []).map((t) => [t.id, t])), [choreTypes.data])

  if (profile.isPending || events.isPending) return <FullScreenSpinner />
  if (events.error) return <p className="mt-8 text-center text-red-700">No se pudo cargar el calendario: {events.error.message}</p>

  const visible = (events.data ?? []).filter(
    (e) => (!person || e.member_ids.length === 0 || e.member_ids.includes(person)) && (!typeFilter || e.type_id === typeFilter),
  )
  const done = completions.data ?? []
  const choresOn = (d: Day) =>
    !typeFilter ? (chores.data ?? []).filter((c) => (!person || !c.assignee_id || c.assignee_id === person) && choreIsDue(c, d, done)) : []
  const on = (d: Day) => visible.filter((e) => occursOn(e, d)).sort(byTime)
  const capacity = Math.max(1, Math.floor((gridH / weeks.length - HEAD - 2) / LANE))

  const shiftMonth = (n: number) => {
    const d = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + n, 1)
    setMonth(toDay(d))
  }
  const title = capital(fmt(month, { month: 'long' })) + ' ' + month.slice(0, 4)

  return (
    <section className="flex h-[calc(100dvh-8.75rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-[30rem] flex-col gap-2 md:h-[calc(100dvh-3.5rem-env(safe-area-inset-top))]">
      <div className="flex items-center gap-1">
        <h1 className="mr-auto text-xl font-bold md:text-2xl">{title}</h1>
        <button
          type="button"
          onClick={() => setMonth(today)}
          className="rounded-full px-3 py-1.5 text-sm font-semibold text-stone-600 ring-1 ring-stone-200 transition hover:bg-stone-100 active:scale-95"
        >
          Hoy
        </button>
        <button type="button" onClick={() => shiftMonth(-1)} className="rounded-full p-2 text-stone-500 hover:bg-stone-100" aria-label="Mes anterior">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" onClick={() => shiftMonth(1)} className="rounded-full p-2 text-stone-500 hover:bg-stone-100" aria-label="Mes siguiente">
          <ChevronRight className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="ml-1 hidden items-center gap-1.5 rounded-full bg-brand-700 px-4 py-2 font-semibold text-white shadow-sm transition active:scale-95 md:flex"
        >
          <Plus className="size-5" /> Nuevo
        </button>
      </div>

      {/* Filtros en una sola fila deslizable: personas, tipos y tareas */}
      <div className="-mx-4 flex shrink-0 items-center gap-1.5 overflow-x-auto px-4 pb-0.5 md:mx-0 md:px-0">
        {members.length > 1 &&
          members.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setPerson(person === m.id ? null : m.id)}
              aria-pressed={person === m.id}
              title={m.name}
              className={`flex shrink-0 items-center gap-1 rounded-full bg-white py-0.5 pl-0.5 text-xs font-semibold ring-1 transition ${person === m.id ? 'pr-2.5' : 'pr-0.5 ring-stone-200'}`}
              style={person === m.id ? { boxShadow: `inset 0 0 0 2px ${m.color}` } : undefined}
            >
              <Avatar member={m} size="sm" className="!size-6 !text-xs" />
              {person === m.id && m.name}
            </button>
          ))}
        {members.length > 1 && <span className="mx-0.5 h-5 w-px shrink-0 bg-stone-200" />}
        {typeList.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTypeFilter(typeFilter === t.id ? null : t.id)}
            aria-pressed={typeFilter === t.id}
            className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition"
            style={typeFilter === t.id ? { backgroundColor: t.color, color: inkOn(t.color) } : { backgroundColor: `${t.color}1f`, boxShadow: `inset 0 0 0 1.5px ${t.color}` }}
          >
            {t.emoji} {t.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowChores(!showChores)}
          aria-pressed={showChores}
          className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${showChores ? 'bg-stone-900 text-white ring-stone-900' : 'bg-white text-stone-500 ring-stone-200'}`}
        >
          🧹 Tareas
        </button>
        <button
          type="button"
          onClick={() => setShowTypes(true)}
          className="flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-stone-600 ring-1 ring-stone-200"
        >
          <Settings2 className="size-3.5" /> Tipos
        </button>
      </div>

      {/* Mes completo: en cada día, lo que hay (los de varios días, como una barra) */}
      <div
        className="-mx-4 flex min-h-0 flex-1 flex-col overflow-hidden border-y border-stone-200 bg-white md:mx-0 md:rounded-2xl md:border md:shadow-sm"
        onTouchStart={(ev) => (touch.current = { x: ev.touches[0].clientX, y: ev.touches[0].clientY })}
        onTouchEnd={(ev) => {
          const t = touch.current
          touch.current = null
          if (!t) return
          const dx = ev.changedTouches[0].clientX - t.x
          const dy = ev.changedTouches[0].clientY - t.y
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftMonth(dx < 0 ? 1 : -1)
        }}
      >
        <div className="grid shrink-0 grid-cols-7 border-b border-stone-200 text-center text-[11px] font-semibold text-stone-400">
          {WEEK.map((w) => (
            <span key={w} className="py-1">
              {w}
            </span>
          ))}
        </div>
        <div ref={measure} className="grid min-h-0 flex-1" style={{ gridTemplateRows: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
          {weeks.map((week) => {
            const items: Cell[] = visible
            const extra: Cell[] = showChores
              ? week.flatMap((d) => {
                  const n = choresOn(d).length
                  return n ? [{ id: `tareas-${d}`, title: `🧹 ${n}`, chores: n, start_date: d, end_date: null, repeat_kind: 'none' as const, repeat_until: null, start_time: '99', member_ids: [], type_id: null }] : []
                })
              : []
            const { shown, hidden, room } = fitWeek(layoutWeek([...items, ...extra], week), 7, capacity)
            return (
              <div key={week[0]} className="relative border-b border-stone-100 last:border-b-0">
                <div className="absolute inset-0 grid grid-cols-7">
                  {week.map((d, i) => {
                    const inMonth = d.slice(0, 7) === month.slice(0, 7)
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDay(d)}
                        aria-label={capital(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}
                        className={`flex flex-col items-center pt-0.5 transition hover:bg-stone-50 active:bg-stone-100 ${i ? 'border-l border-stone-100' : ''} ${inMonth ? '' : 'bg-stone-50/70'}`}
                      >
                        <span
                          className={`flex size-[1.15rem] items-center justify-center rounded-full text-[11px] font-semibold leading-none ${
                            d === today ? 'bg-brand-700 text-white' : inMonth ? 'text-stone-700' : 'text-stone-300'
                          }`}
                        >
                          {Number(d.slice(8))}
                        </span>
                      </button>
                    )
                  })}
                </div>
                {shown.map((s) => {
                  const it = s.item
                  const isChores = 'chores' in it
                  const color = isChores ? '#e7e5e4' : eventColor(it, byId, typesById)
                  const span = s.to > s.from
                  const outside = week.slice(s.from, s.to + 1).every((d) => d.slice(0, 7) !== month.slice(0, 7))
                  return (
                    <span
                      key={`${it.id}-${s.from}`}
                      className={`pointer-events-none absolute truncate px-1 text-[10px] font-semibold leading-[15px] md:text-[11px] ${outside ? 'opacity-50' : ''}`}
                      style={{
                        top: HEAD + s.lane * LANE,
                        height: LANE - 2,
                        left: `calc(${(s.from / 7) * 100}% + ${s.cutStart ? 0 : 2}px)`,
                        width: `calc(${((s.to - s.from + 1) / 7) * 100}% - ${(s.cutStart ? 0 : 2) + (s.cutEnd ? 0 : 2)}px)`,
                        backgroundColor: color,
                        color: isChores ? '#57534e' : inkOn(color),
                        borderRadius: `${s.cutStart ? 0 : 4}px ${s.cutEnd ? 0 : 4}px ${s.cutEnd ? 0 : 4}px ${s.cutStart ? 0 : 4}px`,
                        textAlign: span ? 'center' : 'left',
                      }}
                    >
                      {!isChores && !span && it.start_time && <span className="hidden font-normal opacity-80 md:inline">{it.start_time} </span>}
                      {!isChores && it.emoji && `${it.emoji} `}
                      {it.title}
                    </span>
                  )
                })}
                {hidden.map((n, i) =>
                  n > 0 ? (
                    <span
                      key={i}
                      className="pointer-events-none absolute text-center text-[10px] font-bold leading-[15px] text-stone-500"
                      style={{ top: HEAD + room[i] * LANE, left: `${(i / 7) * 100}%`, width: `${100 / 7}%` }}
                    >
                      +{n}
                    </span>
                  ) : null,
                )}
              </div>
            )
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setEditing('new')}
        aria-label="Nuevo evento"
        className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-30 flex size-14 items-center justify-center rounded-2xl bg-brand-700 text-white shadow-lg shadow-brand-900/25 transition active:scale-95 md:hidden"
      >
        <Plus className="size-7" />
      </button>

      {day && !editing && (
        <BottomSheet open onClose={() => setDay(null)} title={day === today ? 'Hoy' : capital(fmt(day, { weekday: 'long', day: 'numeric', month: 'long' }))}>
          <div className="flex flex-col gap-3 pb-2">
            <DayAgenda
              title=""
              events={on(day)}
              byId={byId}
              typesById={typesById}
              chores={choresOn(day)}
              choreTypesById={choreTypesById}
              doneOn={(c) => done.filter((x) => x.chore_id === c.id && x.done_on === day)}
              onOpen={setEditing}
            />
            <button type="button" onClick={() => setEditing('new')} className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-700 py-3 font-semibold text-white active:scale-[0.98]">
              <Plus className="size-5" /> Añadir este día
            </button>
          </div>
        </BottomSheet>
      )}
      {showTypes && hid && <TypesSheet table="event_types" householdId={hid} title="Tipos de evento" onClose={() => setShowTypes(false)} />}
      {editing && hid && (
        <EventSheet
          householdId={hid}
          members={members}
          types={typeList}
          event={editing === 'new' ? null : editing}
          defaultDay={day ?? (month.slice(0, 7) === today.slice(0, 7) ? today : `${month.slice(0, 7)}-01`)}
          defaultMember={person}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  )
}

export function DayAgenda({
  title,
  events,
  byId,
  typesById,
  chores = [],
  choreTypesById,
  doneOn,
  onOpen,
  small,
}: {
  title: string
  events: FamilyEvent[]
  byId: Map<string, FamilyMember>
  typesById?: Map<string, ItemType>
  chores?: Chore[]
  choreTypesById?: Map<string, ItemType>
  doneOn?: (c: Chore) => Completion[]
  onOpen?: (e: FamilyEvent) => void
  small?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {title && <h2 className={small ? 'text-sm font-semibold text-stone-600' : 'text-sm font-bold uppercase tracking-wide text-stone-500'}>{title}</h2>}
      {events.length === 0 && chores.length === 0 && !small && <p className="rounded-2xl bg-white p-4 text-center text-sm text-stone-500 ring-1 ring-stone-200">Nada en el calendario</p>}
      {events.map((e) => (
        <button
          key={e.id}
          type="button"
          onClick={() => onOpen?.(e)}
          className="flex items-center gap-3 overflow-hidden rounded-2xl bg-white p-3 text-left shadow-sm ring-1 ring-stone-200 transition hover:bg-stone-50"
          style={{ borderLeft: `5px solid ${eventColor(e, byId, typesById)}` }}
        >
          <span className="w-12 shrink-0 text-sm font-semibold text-stone-600">
            {e.start_time ?? <span className="text-xs text-stone-400">Todo el día</span>}
            {e.end_time && <span className="block text-xs font-normal text-stone-400">{e.end_time}</span>}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">
              {e.emoji && `${e.emoji} `}
              {e.title}
            </span>
            <span className="flex items-center gap-2 truncate text-xs text-stone-500">
              {e.type_id && typesById?.get(e.type_id) && (
                <span className="font-semibold" style={{ color: typesById.get(e.type_id)!.color }}>
                  {typesById.get(e.type_id)!.name}
                </span>
              )}
              {e.location && (
                <span className="flex items-center gap-0.5 truncate">
                  <MapPin className="size-3" /> {e.location}
                </span>
              )}
              {e.repeat_kind !== 'none' && <Repeat className="size-3 shrink-0" aria-label={REPEAT_LABEL[e.repeat_kind]} />}
              {e.remind_minutes !== null && <Bell className="size-3 shrink-0" aria-label="Con aviso" />}
            </span>
          </span>
          <span className="flex -space-x-2">
            {e.member_ids.map((id) => byId.get(id)).filter(Boolean).slice(0, 3).map((m) => (
              <Avatar key={m!.id} member={m!} size="sm" className="ring-2 ring-white" />
            ))}
          </span>
        </button>
      ))}
      {chores.length > 0 && (
        <div className="mt-1 flex flex-col gap-1 rounded-2xl bg-white p-2 shadow-sm ring-1 ring-stone-200">
          <p className="px-1 text-xs font-semibold uppercase tracking-wide text-stone-400">Tareas del día</p>
          {chores.map((c) => {
            const t = c.type_id ? choreTypesById?.get(c.type_id) : undefined
            const who = doneOn?.(c)[0]
            const m = who ? byId.get(who.member_id) : c.assignee_id ? byId.get(c.assignee_id) : undefined
            return (
              <div key={c.id} className="flex items-center gap-2 rounded-xl px-1 py-1 text-sm">
                <span className="h-5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: t?.color ?? '#d6d3d1' }} />
                <span>{c.emoji}</span>
                <span className={`min-w-0 flex-1 truncate ${who ? 'text-stone-400 line-through' : ''}`}>{c.title}</span>
                {t && <span className="text-[11px] font-semibold" style={{ color: t.color }}>{t.name}</span>}
                {m && <Avatar member={m} size="sm" className="!size-5 !text-xs" />}
                {who && <Check className="size-4 text-brand-700" />}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function EventSheet({
  householdId,
  members,
  types,
  event,
  defaultDay,
  defaultMember,
  onClose,
}: {
  householdId: string
  members: FamilyMember[]
  types: ItemType[]
  event: FamilyEvent | null
  defaultDay: Day
  defaultMember: string | null
  onClose: () => void
}) {
  const [d, setD] = useState<EventDraft>(
    event
      ? { ...event }
      : {
          title: '',
          notes: null,
          location: null,
          emoji: null,
          start_date: defaultDay,
          start_time: '17:00',
          end_date: null,
          end_time: null,
          repeat_kind: 'none',
          repeat_until: null,
          member_ids: defaultMember ? [defaultMember] : [],
          remind_minutes: 60,
          type_id: null,
          weekdays: [],
        },
  )
  const save = useSaveEvent(householdId)
  const del = useDeleteEvent(householdId)
  const allDay = d.start_time === null
  const typeNamed = (name: string) => types.find((t) => t.name.toLowerCase() === name)?.id ?? null
  const templates = [
    { label: '💼 Jornada laboral', title: 'Trabajo', type: 'trabajo', start: '09:00', end: '17:00' },
    { label: '🏫 Cole', title: 'Cole', type: 'colegio', start: '09:00', end: '14:00' },
    { label: '🌙 Turno de noche', title: 'Turno de noche', type: 'trabajo', start: '22:00', end: '06:00' },
  ]

  function submit(e: FormEvent) {
    e.preventDefault()
    if (d.title.trim()) save.mutate({ id: event?.id, draft: d }, { onSuccess: onClose })
  }
  const chip = (on: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-medium transition active:scale-95 ${on ? 'bg-brand-700 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}`
  const input = 'rounded-xl border border-stone-300 px-3 py-2 outline-none focus:border-brand-500'

  return (
    <BottomSheet open onClose={onClose} title={event ? 'Editar evento' : 'Nuevo evento'}>
      <form onSubmit={submit} className="flex flex-col gap-4 pb-2">
        {!event && (
          <div className="flex flex-wrap gap-2">
            {templates.map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() =>
                  setD({
                    ...d,
                    title: d.title || t.title,
                    type_id: typeNamed(t.type) ?? d.type_id,
                    start_time: t.start,
                    end_time: t.end,
                    repeat_kind: 'weekly',
                    weekdays: [1, 2, 3, 4, 5],
                    remind_minutes: null,
                  })
                }
                className="rounded-full bg-stone-100 px-3 py-1.5 text-sm font-medium hover:bg-stone-200"
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
        <input
          autoFocus={!event}
          value={d.title}
          onChange={(e) => setD({ ...d, title: e.target.value })}
          placeholder="Por ejemplo: dentista de Iker"
          maxLength={120}
          className={`${input} py-2.5 text-lg`}
        />
        <div className="flex gap-1 overflow-x-auto">
          {EMOJIS.map((e) => (
            <button
              key={e || 'ninguno'}
              type="button"
              onClick={() => setD({ ...d, emoji: e || null })}
              className={`size-10 shrink-0 rounded-xl text-xl transition ${(d.emoji ?? '') === e ? 'bg-brand-100 ring-2 ring-brand-500' : 'hover:bg-stone-100'}`}
              aria-label={e || 'Sin emoji'}
            >
              {e || <span className="text-sm text-stone-400">—</span>}
            </button>
          ))}
        </div>

        {types.length > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-stone-600">Tipo</p>
            <TypePicker types={types} value={d.type_id} onChange={(type_id) => setD({ ...d, type_id })} />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input type="date" value={d.start_date} onChange={(e) => e.target.value && setD({ ...d, start_date: e.target.value })} className={input} />
          {!allDay && (
            <>
              <input type="time" value={d.start_time ?? ''} onChange={(e) => setD({ ...d, start_time: e.target.value || '09:00' })} className={input} aria-label="Empieza" />
              <span className="text-stone-400">a</span>
              <input type="time" value={d.end_time ?? ''} onChange={(e) => setD({ ...d, end_time: e.target.value || null })} className={input} aria-label="Termina" />
            </>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(e) => setD({ ...d, start_time: e.target.checked ? null : '17:00', end_time: null })}
              className="size-4 accent-brand-600"
            />
            Todo el día
          </label>
        </div>
        {allDay && d.repeat_kind === 'none' && (
          <label className="flex items-center gap-2 text-sm text-stone-600">
            Hasta el
            <input type="date" min={d.start_date} value={d.end_date ?? ''} onChange={(e) => setD({ ...d, end_date: e.target.value || null })} className={input} />
            <span className="text-xs text-stone-400">(opcional, para varios días)</span>
          </label>
        )}

        <div>
          <p className="mb-1.5 text-sm font-medium text-stone-600">¿Para quién?</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setD({ ...d, member_ids: [] })} className={chip(d.member_ids.length === 0)}>
              Toda la familia
            </button>
            {members.map((m) => {
              const sel = d.member_ids.includes(m.id)
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setD({ ...d, member_ids: sel ? d.member_ids.filter((x) => x !== m.id) : [...d.member_ids, m.id] })}
                  className={`${chip(sel)} flex items-center gap-1.5 !pl-1.5`}
                >
                  <Avatar member={m} size="sm" /> {m.name}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-stone-600">Repetir</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(REPEAT_LABEL) as EventRepeat[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setD({ ...d, repeat_kind: k, weekdays: k === 'weekly' && !d.weekdays.length ? [isoWeekday(d.start_date)] : d.weekdays })}
                className={chip(d.repeat_kind === k)}
              >
                {REPEAT_LABEL[k]}
              </button>
            ))}
          </div>
          {d.repeat_kind === 'weekly' && (
            <div className="mt-2 flex flex-wrap items-center gap-1">
              {WEEK.map((name, i) => {
                const n = i + 1
                const on = d.weekdays.includes(n)
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setD({ ...d, weekdays: on ? d.weekdays.filter((x) => x !== n) : [...d.weekdays, n].sort() })}
                    className={`size-10 rounded-full font-semibold transition active:scale-90 ${on ? 'bg-brand-700 text-white' : 'bg-stone-100 text-stone-600'}`}
                  >
                    {name}
                  </button>
                )
              })}
              <button type="button" onClick={() => setD({ ...d, weekdays: [1, 2, 3, 4, 5] })} className="ml-1 rounded-full bg-stone-100 px-3 py-2 text-xs font-semibold text-stone-600">
                L a V
              </button>
            </div>
          )}
          {d.repeat_kind !== 'none' && (
            <label className="mt-2 flex items-center gap-2 text-sm text-stone-600">
              Hasta
              <input type="date" min={d.start_date} value={d.repeat_until ?? ''} onChange={(e) => setD({ ...d, repeat_until: e.target.value || null })} className={input} />
              <span className="text-xs text-stone-400">(vacío = siempre)</span>
            </label>
          )}
        </div>

        <div>
          <p className="mb-1.5 flex items-center gap-1 text-sm font-medium text-stone-600">
            <Bell className="size-4" /> Aviso al móvil
          </p>
          <div className="flex flex-wrap gap-2">
            {REMINDERS.map((r) => (
              <button key={r.label} type="button" onClick={() => setD({ ...d, remind_minutes: r.value })} className={chip(d.remind_minutes === r.value)}>
                {allDay && r.value === 0 ? 'Ese día (9:00)' : r.label}
              </button>
            ))}
          </div>
        </div>

        <input value={d.location ?? ''} onChange={(e) => setD({ ...d, location: e.target.value })} placeholder="Lugar (opcional)" className={input} />
        <textarea value={d.notes ?? ''} onChange={(e) => setD({ ...d, notes: e.target.value })} placeholder="Notas (opcional)" rows={2} className={input} />

        {save.error && <p className="text-sm text-red-700">No se pudo guardar: {save.error.message}</p>}
        <div className="flex gap-2">
          {event && (
            <button
              type="button"
              onClick={() => confirm(event.repeat_kind === 'none' ? '¿Borrar este evento?' : '¿Borrar el evento y todas sus repeticiones?') && del.mutate(event.id, { onSuccess: onClose })}
              className="rounded-xl px-4 py-3 font-semibold text-red-700 hover:bg-red-50"
            >
              Borrar
            </button>
          )}
          <button type="submit" disabled={!d.title.trim() || save.isPending || (d.repeat_kind === 'weekly' && !d.weekdays.length)} className="flex-1 rounded-xl bg-brand-700 py-3 font-semibold text-white disabled:opacity-60">
            Guardar
          </button>
        </div>
      </form>
    </BottomSheet>
  )
}
