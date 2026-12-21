import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react'
import { addDays, isoWeekday, type Day } from '@/features/chores/recurrence'
import { byTime, eventColor, useEvents, type FamilyEvent } from '@/features/calendar/api'
import { isoWeek, occursOn } from '@/features/calendar/recurrence'
import { Avatar } from '@/features/family/Avatar'
import type { FamilyMember } from '@/features/family/api'
import type { ItemType } from '@/features/family/types'

const fmt = (d: Day, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', o).format(new Date(`${d}T12:00`))
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Ahora, como 'HH:MM', para saber qué citas de hoy ya han pasado. */
const nowHHMM = () => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function weekLabel(offset: number, monday: Day) {
  if (offset === 0) return 'Esta semana'
  if (offset === 1) return 'La semana que viene'
  if (offset === -1) return 'La semana pasada'
  const sunday = addDays(monday, 6)
  const sameMonth = monday.slice(0, 7) === sunday.slice(0, 7)
  return `Del ${fmt(monday, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} al ${fmt(sunday, { day: 'numeric', month: 'short' })}`
}

/**
 * La semana de un vistazo (de lunes a domingo): lo que ya pasó se ve apagado y lo que queda, bien visible.
 * En el móvil, un día por fila; en pantallas grandes, siete columnas como un calendario de semana.
 */
export function WeekView({ hid, today, byId, typesById }: { hid: string | undefined; today: Day; byId: Map<string, FamilyMember>; typesById: Map<string, ItemType> }) {
  const [offset, setOffset] = useState(0)
  const monday = addDays(today, 1 - isoWeekday(today) + offset * 7)
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(monday, i)), [monday])
  const events = useEvents(hid, days[0], days[6])
  const now = nowHHMM()

  const perDay = useMemo(() => days.map((d) => (events.data ?? []).filter((e) => occursOn(e, d)).sort(byTime)), [days, events.data])
  const isPast = (d: Day, e: FamilyEvent) => d < today || (d === today && !!(e.end_time ?? e.start_time) && (e.end_time ?? e.start_time)! < now)
  const left = days.reduce((n, d, i) => n + perDay[i].filter((e) => !isPast(d, e)).length, 0)
  const total = perDay.reduce((n, l) => n + l.length, 0)

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
      <div className="flex items-center gap-1">
        <div className="mr-auto min-w-0">
          <h2 className="flex items-center gap-1.5 font-bold">
            🗓️ {weekLabel(offset, monday)}
            <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-500" title="Semana del año">
              S{isoWeek(monday)}
            </span>
          </h2>
          <p className="text-xs text-stone-500">
            {events.isPending
              ? 'Cargando…'
              : total === 0
                ? 'Nada apuntado'
                : offset < 0 || left === 0
                  ? `${total} cita${total === 1 ? '' : 's'} apuntada${total === 1 ? '' : 's'}`
                  : left === total
                    ? `${total} cita${total === 1 ? '' : 's'} por venir`
                    : `Quedan ${left} de ${total} citas`}
          </p>
        </div>
        {offset !== 0 && (
          <button type="button" onClick={() => setOffset(0)} className="rounded-full px-3 py-1 text-xs font-semibold text-stone-600 ring-1 ring-stone-200 transition hover:bg-stone-100 active:scale-95">
            Hoy
          </button>
        )}
        <button type="button" onClick={() => setOffset(offset - 1)} className="rounded-full p-2 text-stone-500 transition hover:bg-stone-100 active:scale-90" aria-label="Semana anterior">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" onClick={() => setOffset(offset + 1)} className="rounded-full p-2 text-stone-500 transition hover:bg-stone-100 active:scale-90" aria-label="Semana siguiente">
          <ChevronRight className="size-5" />
        </button>
      </div>

      <ol key={monday} className="stagger -mx-1 flex animate-fade-in flex-col lg:mx-0 lg:grid lg:grid-cols-7 lg:gap-1.5">
        {days.map((d, i) => {
          const isToday = d === today
          const past = d < today
          const list = perDay[i]
          return (
            <li
              key={d}
              className={`flex gap-3 rounded-xl px-1 py-2 lg:min-h-48 lg:flex-col lg:gap-1.5 lg:p-1.5 lg:ring-1 ${
                isToday ? 'bg-brand-50 ring-brand-200 lg:ring-2' : 'ring-stone-200'
              } ${i > 0 && !isToday && days[i - 1] !== today ? 'border-t border-stone-100 lg:border-t-0' : ''} ${past ? 'opacity-55' : ''}`}
            >
              <Link
                to={`/calendario?dia=${d}`}
                className="flex w-11 shrink-0 flex-col items-center pt-0.5 lg:w-auto lg:flex-row lg:justify-between lg:px-1 lg:pt-0"
                aria-label={capital(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}
              >
                <span className={`text-[11px] font-semibold uppercase ${isToday ? 'text-brand-700' : 'text-stone-400'}`}>{fmt(d, { weekday: 'short' }).replace('.', '')}</span>
                <span
                  className={`flex size-8 items-center justify-center rounded-full text-lg font-bold lg:size-7 lg:text-base ${isToday ? 'bg-brand-700 text-white' : 'text-stone-800'}`}
                >
                  {Number(d.slice(8))}
                </span>
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                {list.length === 0 ? (
                  <Link to={`/calendario?dia=${d}`} className="flex flex-1 items-center text-sm text-stone-300 lg:items-start lg:px-1 lg:text-xs">
                    {isToday ? 'Día libre' : '—'}
                  </Link>
                ) : (
                  list.map((e) => <WeekEvent key={e.id} day={d} event={e} done={!past && isPast(d, e)} byId={byId} typesById={typesById} />)
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function WeekEvent({ day, event: e, done, byId, typesById }: { day: Day; event: FamilyEvent; done: boolean; byId: Map<string, FamilyMember>; typesById: Map<string, ItemType> }) {
  const color = eventColor(e, byId, typesById)
  const multi = e.repeat_kind === 'none' && !!e.end_date && e.end_date > e.start_date
  const members = e.member_ids.map((id) => byId.get(id)).filter(Boolean) as FamilyMember[]
  return (
    <Link
      to={`/calendario?dia=${day}`}
      className={`flex items-center gap-2 overflow-hidden rounded-lg py-1.5 pl-2 pr-1.5 transition active:scale-[0.98] lg:flex-col lg:items-stretch lg:gap-0.5 lg:py-1 ${done ? 'opacity-50' : ''}`}
      style={{ backgroundColor: `${color}14`, borderLeft: `4px solid ${color}` }}
    >
      <span className="w-11 shrink-0 text-xs font-semibold text-stone-600 lg:w-auto lg:text-[11px]">
        {e.start_time ? (
          <>
            {e.start_time}
            {e.end_time && <span className="hidden font-normal text-stone-400 lg:inline">–{e.end_time}</span>}
          </>
        ) : (
          <span className="text-[11px] text-stone-400">{multi ? `${day === e.start_date ? 'Empieza' : day === e.end_date ? 'Termina' : 'Sigue'}` : 'Todo el día'}</span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-1 text-sm font-semibold leading-snug lg:line-clamp-2 lg:text-xs">
          {e.emoji && `${e.emoji} `}
          {e.title}
        </span>
        {e.location && (
          <span className="flex items-center gap-0.5 truncate text-[11px] text-stone-500">
            <MapPin className="size-3 shrink-0" /> <span className="truncate">{e.location}</span>
          </span>
        )}
      </span>
      {members.length > 0 && (
        <span className="flex shrink-0 -space-x-1.5 lg:mt-0.5">
          {members.slice(0, 3).map((m) => (
            <Avatar key={m.id} member={m} size="sm" className="!size-5 !text-[11px] ring-2 ring-white" />
          ))}
        </span>
      )}
    </Link>
  )
}
