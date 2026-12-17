import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ChefHat, ChevronRight, ListChecks, Sparkles, Star } from 'lucide-react'
import { FullScreenSpinner } from '@/components/FullScreenSpinner'
import { useProfile } from '@/features/household/api'
import { fetchLists } from '@/features/lists/api'
import { Avatar } from '@/features/family/Avatar'
import { useFamily, useFamilyRealtime } from '@/features/family/api'
import { choreIsDue, useChores, useCompletions } from '@/features/chores/api'
import { toDay } from '@/features/chores/recurrence'
import { byTime, useEvents, useEventsRealtime } from '@/features/calendar/api'
import { occursOn } from '@/features/calendar/recurrence'
import { DayAgenda } from '@/features/calendar/CalendarPage'
import { useTypes } from '@/features/family/types'
import { SLOTS, useMealPlan, useMealPlanRealtime } from '@/features/mealplan/api'

function greeting(h: number) {
  if (h < 6) return 'Buenas noches'
  if (h < 14) return 'Buenos días'
  if (h < 21) return 'Buenas tardes'
  return 'Buenas noches'
}

const card = 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200'

/** Resumen del día para toda la familia. */
export function TodayPage() {
  const profile = useProfile()
  const hid = profile.data?.default_household_id ?? undefined
  const today = toDay(new Date())
  const family = useFamily(hid)
  const chores = useChores(hid)
  const completions = useCompletions(hid, today)
  const lists = useQuery({ queryKey: ['lists'], queryFn: fetchLists })
  const events = useEvents(hid, today, today)
  const meals = useMealPlan(hid, today, today)
  const eventTypes = useTypes('event_types', hid)
  useFamilyRealtime(hid)
  useEventsRealtime(hid)
  useMealPlanRealtime(hid)

  if (profile.isPending) return <FullScreenSpinner />

  const done = completions.data ?? []
  const due = (chores.data ?? []).filter((c) => choreIsDue(c, today, done))
  const isDone = (id: string) => done.some((c) => c.chore_id === id && c.done_on === today)
  const anyone = due.filter((c) => !c.assignee_id)
  const me = family.data?.find((m) => m.user_id === profile.data?.id)
  const firstName = (me?.name ?? profile.data?.display_name ?? '').split(' ')[0]
  const pendingLists = (lists.data ?? []).filter((l) => l.pending > 0)
  const rawDate = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  const date = rawDate.charAt(0).toUpperCase() + rawDate.slice(1)
  const todayEvents = (events.data ?? []).filter((e) => occursOn(e, today)).sort(byTime)
  const byId = new Map((family.data ?? []).map((m) => [m.id, m]))
  const todayMeals = meals.data ?? []

  return (
    <section className="flex flex-col gap-4">
      <div>
        <p className="text-sm font-medium text-stone-500">{date}</p>
        <h1 className="text-2xl font-bold">
          {greeting(new Date().getHours())}
          {firstName && `, ${firstName}`} 👋
        </h1>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className={`${card} flex flex-col gap-2`}>
          <Link to="/calendario" className="flex items-center justify-between">
            <h2 className="font-bold">📅 Agenda de hoy</h2>
            <ChevronRight className="size-4 text-stone-400" />
          </Link>
          {todayEvents.length === 0 ? (
            <p className="text-sm text-stone-500">Nada en el calendario para hoy.</p>
          ) : (
            <DayAgenda title="" events={todayEvents} byId={byId} typesById={new Map((eventTypes.data ?? []).map((x) => [x.id, x]))} small />
          )}
        </div>

        <Link to="/comidas" className={`${card} flex flex-col gap-2 transition hover:ring-brand-500`}>
          <div className="flex items-center justify-between">
            <h2 className="font-bold">🍽️ Hoy comemos</h2>
            <ChevronRight className="size-4 text-stone-400" />
          </div>
          {todayMeals.length === 0 ? (
            <p className="text-sm text-stone-500">Aún no hay nada planeado. Organiza la semana en el plan de comidas.</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {SLOTS.map((s) => {
                const list = todayMeals.filter((m) => m.slot === s.key)
                if (!list.length) return null
                return (
                  <li key={s.key} className="text-sm">
                    <span className="font-semibold text-stone-500">{s.label}: </span>
                    {list.map((m) => `${m.recipe?.emoji ?? ''} ${m.title}`.trim()).join(', ')}
                  </li>
                )
              })}
            </ul>
          )}
        </Link>

        <Link to="/tareas" className={`${card} flex flex-col gap-3 transition hover:ring-brand-500`}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold">🧹 Tareas de hoy</h2>
            <span className="text-sm text-stone-500">
              {due.filter((c) => isDone(c.id)).length} de {due.length}
              <ChevronRight className="ml-1 inline size-4" />
            </span>
          </div>
          {due.length === 0 ? (
            <p className="text-sm text-stone-500">{(chores.data ?? []).length ? 'Hoy no toca ninguna tarea 🎉' : 'Crea las tareas de casa y repartid puntos.'}</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {family.data?.map((m) => {
                const mine = due.filter((c) => c.assignee_id === m.id)
                const doneMine = done.filter((c) => c.member_id === m.id && c.done_on === today)
                if (!mine.length && !doneMine.length) return null
                const n = mine.filter((c) => isDone(c.id)).length
                const pct = mine.length ? Math.round((n / mine.length) * 100) : 100
                const pts = doneMine.reduce((s, c) => s + c.points, 0)
                return (
                  <li key={m.id} className="flex items-center gap-3">
                    <Avatar member={m} />
                    <div className="flex-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium">{m.name}</span>
                        <span className="flex items-center gap-1 text-stone-500">
                          {mine.length > 0 && `${n}/${mine.length} · `}
                          <Star className="size-3.5 fill-amber-400 text-amber-400" />+{pts}
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: m.color }} />
                      </div>
                    </div>
                  </li>
                )
              })}
              {anyone.length > 0 && (
                <li className="text-sm text-stone-500">
                  Para quien quiera: {anyone.filter((c) => !isDone(c.id)).map((c) => `${c.emoji} ${c.title}`).join(', ') || 'todas hechas ✓'}
                </li>
              )}
            </ul>
          )}
        </Link>

        <div className={`${card} flex flex-col gap-2`}>
          <h2 className="flex items-center gap-2 font-bold">
            <ListChecks className="size-5 text-brand-700" /> Compra
          </h2>
          {lists.isPending ? (
            <p className="text-sm text-stone-500">Cargando…</p>
          ) : pendingLists.length === 0 ? (
            <Link to="/listas" className="text-sm text-stone-500">
              No falta nada en las listas 👌
            </Link>
          ) : (
            <ul className="flex flex-col">
              {pendingLists.map((l) => (
                <li key={l.id}>
                  <Link to={`/listas/${l.id}`} className="flex items-center gap-2 rounded-xl px-1 py-2 hover:bg-stone-50">
                    <span className="text-xl">{l.emoji ?? '📝'}</span>
                    <span className="flex-1 font-medium">{l.name}</span>
                    <span className="text-sm text-stone-500">{l.pending} pendiente{l.pending === 1 ? '' : 's'}</span>
                    <ChevronRight className="size-4 text-stone-400" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Link to="/recetas?ver=sugerencias" className={`${card} flex items-center gap-3 transition hover:ring-brand-500`}>
          <span className="flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Sparkles className="size-6" />
          </span>
          <span className="flex-1">
            <span className="block font-bold">¿Qué cocino hoy?</span>
            <span className="block text-sm text-stone-500">Ideas con lo que hay en la despensa</span>
          </span>
          <ChefHat className="size-5 text-stone-400" />
        </Link>
      </div>
    </section>
  )
}
