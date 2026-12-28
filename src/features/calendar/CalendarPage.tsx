import { memo, useCallback, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { useSearchParams } from 'react-router'
import { Bell, ChevronLeft, Clock, ChevronRight, MapPin, Plus, Repeat, Settings2 } from 'lucide-react'
import { BottomSheet } from '@/components/BottomSheet'
import { EmojiPicker } from '@/components/EmojiPicker'
import { useProfile } from '@/features/household/api'
import { Avatar } from '@/features/family/Avatar'
import { useFamily, type FamilyMember } from '@/features/family/api'
import { addDays, isoWeekday, toDay, type Day } from '@/features/chores/recurrence'
import { TimeWheel } from '@/components/WheelPicker'
import { addMinutes, minutesBetween } from '@/lib/time'
import { tick } from '@/lib/haptics'
import { useTypes, type ItemType } from '@/features/family/types'
import { TypePicker, TypesSheet } from '@/features/family/TypesSheet'
import { fitWeek, isoWeek, layoutWeek, monthGrid, occursOn, REPEAT_LABEL, type EventRepeat } from './recurrence'
import { byTime, eventColor, REMINDERS, useDeleteEvent, useEvents, useEventsRealtime, useSaveEvent, type EventDraft, type FamilyEvent } from './api'

const WEEK = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const EMOJIS = ['', '🎂', '🩺', '🦷', '⚽', '🎹', '🏊', '🏫', '✈️', '🎉', '👵', '🍽️', '💼', '🐶', '🚗', '💇']
const fmt = (d: Day, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', o).format(new Date(`${d}T12:00`))
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const shift = (month: Day, n: number) => toDay(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + n, 1))
const monthsApart = (a: Day, b: Day) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7))

/** Texto blanco u oscuro según lo claro que sea el color de fondo. */
const inkOn = (hex: string) => {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16)
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return lum > 0.68 ? '#1c1917' : '#fff'
}

const HEAD = 22 // alto del número del día
const LANE = 17 // alto de cada fila de eventos
const SLIDE_MS = 320
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
/** Posición de la tira de meses (anterior · actual · siguiente) */
const AT = { prev: '0%', current: '-33.3333%', next: '-66.6667%' }

/**
 * Deslizar de mes como en el calendario del móvil: la cuadrícula sigue al dedo, se ven los
 * meses de al lado y al soltar se coloca sola. Los botones usan la misma animación.
 */
function useMonthSwipe(onCommit: (n: 1 | -1) => void) {
  const track = useRef<HTMLDivElement>(null)
  const g = useRef<{ x: number; y: number; t: number; axis: 'x' | 'y' | null; id: number; w: number } | null>(null)
  const busy = useRef(false)
  const suppressClick = useRef(false)

  const place = (x: string, ms = 0) => {
    const el = track.current
    if (!el) return
    el.style.transition = ms ? `transform ${ms}ms ${EASE}` : 'none'
    el.style.transform = `translate3d(${x}, 0, 0)`
  }

  const settle = useCallback(
    (n: 1 | -1 | 0, ms = SLIDE_MS) => {
      const el = track.current
      if (!el) return
      busy.current = true
      place(n === 1 ? AT.next : n === -1 ? AT.prev : AT.current, ms)
      let done = false
      const finish = () => {
        if (done) return
        done = true
        el.removeEventListener('transitionend', finish)
        if (n) flushSync(() => onCommit(n))
        // El mes nuevo ya está en el centro: se recoloca la tira sin animación, en el mismo fotograma
        place(AT.current)
        busy.current = false
      }
      el.addEventListener('transitionend', finish)
      window.setTimeout(finish, ms + 80)
    },
    [onCommit],
  )

  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.pointerType === 'mouse' || busy.current) return
    g.current = { x: e.clientX, y: e.clientY, t: performance.now(), axis: null, id: e.pointerId, w: track.current?.parentElement?.clientWidth ?? 1 }
  }
  const onPointerMove = (e: ReactPointerEvent) => {
    const s = g.current
    if (!s || s.id !== e.pointerId) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (!s.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (s.axis === 'y') return
      try {
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      } catch {
        // sin captura sigue funcionando mientras el dedo esté encima
      }
    }
    if (s.axis !== 'x') return
    place(`calc(${AT.current} + ${dx}px)`)
  }
  const onPointerUp = (e: ReactPointerEvent) => {
    const s = g.current
    g.current = null
    if (!s || s.axis !== 'x' || s.id !== e.pointerId) return
    suppressClick.current = true
    window.setTimeout(() => (suppressClick.current = false), 50)
    const dx = e.clientX - s.x
    const speed = Math.abs(dx) / Math.max(1, performance.now() - s.t)
    const n = Math.abs(dx) > s.w * 0.22 || (Math.abs(dx) > 30 && speed > 0.45) ? (dx < 0 ? 1 : -1) : 0
    if (n) tick()
    // Lo que queda de recorrido va más rápido si el gesto fue rápido
    settle(n, n ? Math.max(180, Math.min(SLIDE_MS, ((s.w - Math.abs(dx)) / Math.max(speed, 0.8)) * 1.4)) : 240)
  }
  const onClickCapture = (e: React.MouseEvent) => {
    if (suppressClick.current) {
      e.stopPropagation()
      e.preventDefault()
    }
  }

  return {
    track,
    go: (n: 1 | -1) => !busy.current && settle(n),
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onClickCapture },
  }
}

export function CalendarPage() {
  const profile = useProfile()
  const hid = profile.data?.default_household_id ?? undefined
  const today = toDay(new Date())
  // Desde «Hoy» se llega con ?dia=AAAA-MM-DD: se abre ese mes con el día desplegado
  const [params] = useSearchParams()
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(params.get('dia') ?? '') ? params.get('dia')! : null
  const [month, setMonth] = useState<Day>(asked ?? today)
  const [day, setDay] = useState<Day | null>(asked)
  const [person, setPerson] = useState<string | null>(null)
  const [editing, setEditing] = useState<FamilyEvent | 'new' | null>(null)
  const prev = shift(month, -1)
  const next = shift(month, 1)
  const prevGrid = monthGrid(prev)
  const nextGrid = monthGrid(next)
  const family = useFamily(hid)
  // Se cargan también los meses de al lado: al deslizar ya se ven con sus eventos
  const events = useEvents(hid, prevGrid[0], nextGrid[nextGrid.length - 1])
  const types = useTypes('event_types', hid)
  useEventsRealtime(hid)
  const [typeFilter, setTypeFilter] = useState<string | null>(null)
  const [showTypes, setShowTypes] = useState(false)
  const [gridH, setGridH] = useState(0)
  const [jump, setJump] = useState('')
  const [showWeeks, setShowWeeks] = useState(() => localStorage.getItem('calendario-semanas') === '1')
  const toggleWeeks = () => {
    localStorage.setItem('calendario-semanas', showWeeks ? '0' : '1')
    setShowWeeks(!showWeeks)
  }
  const observer = useRef<ResizeObserver | null>(null)
  const measure = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect()
    if (!el) return
    observer.current = new ResizeObserver(([entry]) => setGridH(entry.contentRect.height))
    observer.current.observe(el)
  }, [])

  const commit = useCallback((n: 1 | -1) => {
    setJump('')
    setMonth((m) => shift(m, n))
  }, [])
  const swipe = useMonthSwipe(commit)

  const members = useMemo(() => family.data ?? [], [family.data])
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members])
  const typeList = useMemo(() => types.data ?? [], [types.data])
  const typesById = useMemo(() => new Map(typeList.map((t) => [t.id, t])), [typeList])
  const visible = useMemo(
    () => (events.data ?? []).filter((e) => (!person || e.member_ids.length === 0 || e.member_ids.includes(person)) && (!typeFilter || e.type_id === typeFilter)),
    [events.data, person, typeFilter],
  )
  const openDay = useCallback((d: Day) => setDay(d), [])

  if (events.error) return <p className="mt-8 text-center text-red-700">No se pudo cargar el calendario: {events.error.message}</p>

  const on = (d: Day) => visible.filter((e) => occursOn(e, d)).sort(byTime)

  const goToday = () => {
    const n = monthsApart(month, today)
    if (n === 1 || n === -1) return swipe.go(n)
    if (n) {
      setJump(n > 0 ? 'month-next' : 'month-prev')
      setMonth(today)
    }
  }
  const title = capital(fmt(month, { month: 'long' })) + ' ' + month.slice(0, 4)
  const view = { today, visible, byId, typesById, gridH, showWeeks, selected: day, onDay: openDay }

  return (
    <section className="flex h-[calc(100dvh-8.75rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-[30rem] flex-col gap-2 md:h-[calc(100dvh-3.5rem-env(safe-area-inset-top))]">
      <div className="flex items-center gap-1">
        <h1 key={title} className="mr-auto animate-fade-in whitespace-nowrap text-xl font-bold md:text-2xl">
          {title}
          {showWeeks && month.slice(0, 7) === today.slice(0, 7) && <span className="ml-1.5 rounded-md bg-stone-100 px-1.5 py-0.5 align-middle text-xs font-semibold text-stone-500" title="Semana del año">S{isoWeek(today)}</span>}
        </h1>
        <button
          type="button"
          onClick={goToday}
          className="rounded-full px-3 py-1.5 text-sm font-semibold text-stone-600 ring-1 ring-stone-200 transition hover:bg-stone-100 active:scale-95"
        >
          Hoy
        </button>
        <button type="button" onClick={() => swipe.go(-1)} className="rounded-full p-2 text-stone-500 transition hover:bg-stone-100 active:scale-90" aria-label="Mes anterior">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" onClick={() => swipe.go(1)} className="rounded-full p-2 text-stone-500 transition hover:bg-stone-100 active:scale-90" aria-label="Mes siguiente">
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

      {/* Filtros en una sola fila deslizable: personas y tipos */}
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
            style={
              typeFilter === t.id
                ? { backgroundColor: t.color, color: inkOn(t.color) }
                : {
                    backgroundColor: `${t.color}1f`,
                    boxShadow: `inset 0 0 0 1.5px ${t.color}`,
                  }
            }
          >
            {t.emoji} {t.name}
          </button>
        ))}
        <button
          type="button"
          onClick={toggleWeeks}
          aria-pressed={showWeeks}
          className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${showWeeks ? 'bg-stone-900 text-white ring-stone-900' : 'bg-white text-stone-600 ring-stone-200'}`}
        >
          Nº semana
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
      <div className="-mx-4 flex min-h-0 flex-1 flex-col overflow-hidden border-y border-stone-200 bg-white md:mx-0 md:rounded-2xl md:border md:shadow-sm">
        <div className="flex shrink-0 border-b border-stone-200 text-center text-[11px] font-semibold text-stone-400">
          {showWeeks && <span className="w-6 shrink-0 py-1 text-[10px] font-medium text-stone-300 md:w-8">S</span>}
          <div className="grid flex-1 grid-cols-7">
            {WEEK.map((w) => (
              <span key={w} className="py-1">
                {w}
              </span>
            ))}
          </div>
        </div>
        <div ref={measure} className="relative min-h-0 flex-1 touch-pan-y overflow-hidden" {...swipe.handlers}>
          <div ref={swipe.track} className="flex h-full w-[300%] will-change-transform" style={{ transform: `translate3d(${AT.current}, 0, 0)` }}>
            {[prev, month, next].map((m) => (
              <div key={m.slice(0, 7)} className={`h-full w-1/3 shrink-0 ${m === month ? jump : ''}`} inert={m !== month}>
                <MonthView month={m} {...view} />
              </div>
            ))}
          </div>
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
            <DayAgenda title="" events={on(day)} stagger byId={byId} typesById={typesById} onOpen={setEditing} />
            <button
              type="button"
              onClick={() => setEditing('new')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-700 py-3 font-semibold text-white active:scale-[0.98]"
            >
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

/** Un mes de la cuadrícula. Se memoriza: al arrastrar no se vuelve a pintar nada. */
const MonthView = memo(function MonthView({
  month,
  today,
  visible,
  byId,
  typesById,
  gridH,
  showWeeks,
  selected,
  onDay,
}: {
  month: Day
  today: Day
  visible: FamilyEvent[]
  byId: Map<string, FamilyMember>
  typesById: Map<string, ItemType>
  gridH: number
  showWeeks: boolean
  selected: Day | null
  onDay: (d: Day) => void
}) {
  const grid = monthGrid(month)
  const weeks = Array.from({ length: grid.length / 7 }, (_, i) => grid.slice(i * 7, i * 7 + 7))
  const capacity = Math.max(1, Math.floor((gridH / weeks.length - HEAD - 2) / LANE))
  const ym = month.slice(0, 7)

  return (
    <div className="grid h-full" style={{ gridTemplateRows: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
      {weeks.map((week) => {
        const { shown, hidden, room } = fitWeek(layoutWeek(visible, week), 7, capacity)
        return (
          <div key={week[0]} className="flex border-b border-stone-100 last:border-b-0">
            {showWeeks && (
              <span className="w-6 shrink-0 border-r border-stone-100 bg-stone-50 pt-1 text-center text-[10px] font-semibold tabular-nums text-stone-400 md:w-8" title={`Semana ${isoWeek(week[0])}`}>
                {isoWeek(week[0])}
              </span>
            )}
            <div className="relative flex-1">
              <div className="absolute inset-0 grid grid-cols-7">
                {week.map((d, i) => {
                  const inMonth = d.slice(0, 7) === ym
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onDay(d)}
                      aria-label={capital(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}
                      className={`flex flex-col items-center pt-0.5 transition-colors duration-150 hover:bg-stone-50 active:bg-stone-100 ${i ? 'border-l border-stone-100' : ''} ${
                        selected === d ? '!bg-brand-50' : inMonth ? '' : 'bg-stone-50/70'
                      }`}
                    >
                      <span
                        className={`flex size-[1.15rem] items-center justify-center rounded-full text-[11px] font-semibold leading-none transition-colors ${
                          d === today ? 'bg-brand-700 text-white' : selected === d ? 'bg-brand-100 text-brand-800' : inMonth ? 'text-stone-700' : 'text-stone-300'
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
                const color = eventColor(it, byId, typesById)
                const span = s.to > s.from
                const outside = week.slice(s.from, s.to + 1).every((d) => d.slice(0, 7) !== ym)
                return (
                  <span
                    key={`${it.id}-${s.from}`}
                    className={`event-bar pointer-events-none absolute truncate px-1 text-[10px] font-semibold leading-[15px] md:text-[11px] ${outside ? 'opacity-50' : ''}`}
                    style={{
                      top: HEAD + s.lane * LANE,
                      height: LANE - 2,
                      left: `calc(${(s.from / 7) * 100}% + ${s.cutStart ? 0 : 2}px)`,
                      width: `calc(${((s.to - s.from + 1) / 7) * 100}% - ${(s.cutStart ? 0 : 2) + (s.cutEnd ? 0 : 2)}px)`,
                      backgroundColor: color,
                      color: inkOn(color),
                      borderRadius: `${s.cutStart ? 0 : 4}px ${s.cutEnd ? 0 : 4}px ${s.cutEnd ? 0 : 4}px ${s.cutStart ? 0 : 4}px`,
                      textAlign: span ? 'center' : 'left',
                    }}
                  >
                    {!span && it.start_time && <span className="hidden font-normal opacity-80 md:inline">{it.start_time} </span>}
                    {it.emoji && `${it.emoji} `}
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
          </div>
        )
      })}
    </div>
  )
})

export function DayAgenda({
  title,
  events,
  byId,
  typesById,
  onOpen,
  small,
  stagger,
}: {
  title: string
  events: FamilyEvent[]
  byId: Map<string, FamilyMember>
  typesById?: Map<string, ItemType>
  onOpen?: (e: FamilyEvent) => void
  small?: boolean
  /** Las filas entran una tras otra (al abrir el día) */
  stagger?: boolean
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${stagger ? 'stagger' : ''}`}>
      {title && <h2 className={small ? 'text-sm font-semibold text-stone-600' : 'text-sm font-bold uppercase tracking-wide text-stone-500'}>{title}</h2>}
      {events.length === 0 && !small && <p className="rounded-2xl bg-white p-4 text-center text-sm text-stone-500 ring-1 ring-stone-200">Nada en el calendario</p>}
      {events.map((e) => (
        <button
          key={e.id}
          type="button"
          onClick={() => onOpen?.(e)}
          className="flex items-center gap-3 overflow-hidden rounded-2xl bg-white p-3 text-left shadow-sm ring-1 ring-stone-200 transition hover:bg-stone-50 active:scale-[0.98]"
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
            {e.notes && <span className="mt-1 block whitespace-pre-line text-sm text-stone-600 [overflow-wrap:anywhere]">{e.notes}</span>}
          </span>
          <span className="flex -space-x-2">
            {e.member_ids
              .map((id) => byId.get(id))
              .filter(Boolean)
              .slice(0, 3)
              .map((m) => (
                <Avatar key={m!.id} member={m!} size="sm" className="ring-2 ring-white" />
              ))}
          </span>
        </button>
      ))}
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
          end_time: '18:00',
          repeat_kind: 'none',
          repeat_until: null,
          member_ids: defaultMember ? [defaultMember] : [],
          // Por defecto sin aviso: se elige solo cuando hace falta
          remind_minutes: null,
          type_id: null,
          weekdays: [],
        },
  )
  const save = useSaveEvent(householdId)
  const del = useDeleteEvent(householdId)
  const allDay = d.start_time === null
  const [moreEmojis, setMoreEmojis] = useState(false)
  const [wheel, setWheel] = useState<'start' | 'end' | null>(null)
  const typeNamed = (name: string) => types.find((t) => t.name.toLowerCase() === name)?.id ?? null
  const templates = [
    {
      label: '💼 Jornada laboral',
      title: 'Trabajo',
      type: 'trabajo',
      start: '09:00',
      end: '17:00',
    },
    {
      label: '🏫 Cole',
      title: 'Cole',
      type: 'colegio',
      start: '09:00',
      end: '14:00',
    },
    {
      label: '🌙 Turno de noche',
      title: 'Turno de noche',
      type: 'trabajo',
      start: '22:00',
      end: '06:00',
    },
  ]

  // Si el evento lleva un emoji que no está en la fila rápida, se enseña el primero
  const quickEmojis = d.emoji && !EMOJIS.includes(d.emoji) ? ['', d.emoji, ...EMOJIS.slice(1)] : EMOJIS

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
        {/* Cuándo: como en el reloj del móvil, la hora se elige con una ruleta */}
        <div className="flex flex-col rounded-2xl bg-stone-50 ring-1 ring-stone-200">
          <label className="flex items-center gap-3 px-4 py-3">
            <Clock className="size-5 text-stone-400" />
            <span className="flex-1 font-medium">Todo el día</span>
            <input
              type="checkbox"
              role="switch"
              checked={allDay}
              onChange={(e) => {
                setWheel(null)
                setD({
                  ...d,
                  start_time: e.target.checked ? null : '17:00',
                  end_time: e.target.checked ? null : '18:00',
                })
              }}
              className="peer sr-only"
            />
            <span
              className="relative h-7 w-12 rounded-full bg-stone-300 transition peer-checked:bg-brand-700 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 after:absolute after:left-0.5 after:top-0.5 after:size-6 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5"
              aria-hidden
            />
          </label>
          <div className="flex items-center gap-2 border-t border-stone-200 py-1 pl-12 pr-2">
            <DateField
              value={d.start_date}
              onChange={(v) =>
                setD({
                  ...d,
                  start_date: v,
                  end_date: d.end_date && d.end_date < v ? null : d.end_date,
                })
              }
              label="Fecha"
            />
            {!allDay && <TimeButton value={d.start_time!} open={wheel === 'start'} onClick={() => setWheel(wheel === 'start' ? null : 'start')} label="Empieza" />}
          </div>
          {!allDay && wheel === 'start' && (
            <div className="px-4 pb-2">
              <TimeWheel
                value={d.start_time!}
                onChange={(t) =>
                  setD({
                    ...d,
                    start_time: t,
                    end_time: d.end_time ? addMinutes(t, minutesBetween(d.start_time!, d.end_time)) : null,
                  })
                }
              />
            </div>
          )}
          {!allDay ? (
            <>
              <div className="flex items-center gap-2 border-t border-stone-200 py-1 pl-12 pr-2">
                <span className="flex-1 py-2 text-stone-500">Termina</span>
                {d.end_time ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setWheel(null)
                        setD({ ...d, end_time: null })
                      }}
                      className="rounded-full px-2 py-1 text-xs text-stone-400 hover:bg-stone-100"
                    >
                      Sin hora de fin
                    </button>
                    <TimeButton value={d.end_time} open={wheel === 'end'} onClick={() => setWheel(wheel === 'end' ? null : 'end')} label="Termina" />
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setD({ ...d, end_time: addMinutes(d.start_time!, 60) })
                      setWheel('end')
                    }}
                    className="rounded-xl px-3 py-2 font-medium text-brand-700 hover:bg-brand-50"
                  >
                    Añadir
                  </button>
                )}
              </div>
              {wheel === 'end' && d.end_time && (
                <div className="px-4 pb-2">
                  <TimeWheel value={d.end_time} onChange={(t) => setD({ ...d, end_time: t })} />
                </div>
              )}
            </>
          ) : (
            d.repeat_kind === 'none' && (
              <div className="flex items-center gap-2 border-t border-stone-200 py-1 pl-12 pr-2">
                <span className="text-stone-500">Hasta</span>
                {d.end_date ? (
                  <>
                    <DateField value={d.end_date} min={d.start_date} onChange={(v) => setD({ ...d, end_date: v })} label="Hasta" />
                    <button type="button" onClick={() => setD({ ...d, end_date: null })} className="rounded-full px-2 py-1 text-xs text-stone-400 hover:bg-stone-100">
                      Quitar
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setD({ ...d, end_date: addDays(d.start_date, 1) })}
                    className="ml-auto rounded-xl px-3 py-2 font-medium text-brand-700 hover:bg-brand-50"
                  >
                    Varios días
                  </button>
                )}
              </div>
            )
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto p-0.5">
            {quickEmojis.map((e) => (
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
          <button
            type="button"
            onClick={() => setMoreEmojis(!moreEmojis)}
            aria-expanded={moreEmojis}
            aria-label="Más emoticonos"
            className={`flex size-10 shrink-0 items-center justify-center rounded-xl transition active:scale-90 ${moreEmojis ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-600'}`}
          >
            <Plus className={`size-5 transition-transform ${moreEmojis ? 'rotate-45' : ''}`} />
          </button>
        </div>
        {moreEmojis && <EmojiPicker value={d.emoji ?? ''} onChange={(emoji) => setD((prev) => ({ ...prev, emoji }))} />}

        {types.length > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-stone-600">Tipo</p>
            <TypePicker types={types} value={d.type_id} onChange={(type_id) => setD({ ...d, type_id })} />
          </div>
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
                  onClick={() =>
                    setD({
                      ...d,
                      member_ids: sel ? d.member_ids.filter((x) => x !== m.id) : [...d.member_ids, m.id],
                    })
                  }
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
                onClick={() =>
                  setD({
                    ...d,
                    repeat_kind: k,
                    weekdays: k === 'weekly' && !d.weekdays.length ? [isoWeekday(d.start_date)] : d.weekdays,
                  })
                }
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
                    onClick={() =>
                      setD({
                        ...d,
                        weekdays: on ? d.weekdays.filter((x) => x !== n) : [...d.weekdays, n].sort(),
                      })
                    }
                    className={`size-10 rounded-full font-semibold transition active:scale-90 ${on ? 'bg-brand-700 text-white' : 'bg-stone-100 text-stone-600'}`}
                  >
                    {name}
                  </button>
                )
              })}
              <button
                type="button"
                onClick={() => setD({ ...d, weekdays: [1, 2, 3, 4, 5] })}
                className="ml-1 rounded-full bg-stone-100 px-3 py-2 text-xs font-semibold text-stone-600"
              >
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
              onClick={() =>
                confirm(event.repeat_kind === 'none' ? '¿Borrar este evento?' : '¿Borrar el evento y todas sus repeticiones?') && del.mutate(event.id, { onSuccess: onClose })
              }
              className="rounded-xl px-4 py-3 font-semibold text-red-700 hover:bg-red-50"
            >
              Borrar
            </button>
          )}
          <button
            type="submit"
            disabled={!d.title.trim() || save.isPending || (d.repeat_kind === 'weekly' && !d.weekdays.length)}
            className="flex-1 rounded-xl bg-brand-700 py-3 font-semibold text-white disabled:opacity-60"
          >
            Guardar
          </button>
        </div>
      </form>
    </BottomSheet>
  )
}

/** Fecha que se lee como «viernes, 18 dic» y abre el calendario del móvil al tocarla. */
function DateField({ value, onChange, min, label }: { value: Day; onChange: (v: Day) => void; min?: Day; label: string }) {
  return (
    <label className="relative flex-1 cursor-pointer rounded-xl px-2 py-2 font-medium hover:bg-stone-100">
      {fmt(value, { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '')}
      <input
        type="date"
        aria-label={label}
        value={value}
        min={min}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </label>
  )
}

function TimeButton({ value, open, onClick, label }: { value: string; open: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label}: ${value}`}
      aria-expanded={open}
      className={`rounded-xl px-3 py-2 text-lg font-semibold tabular-nums transition ${open ? 'bg-brand-50 text-brand-800' : 'hover:bg-stone-100'}`}
    >
      {value}
    </button>
  )
}
