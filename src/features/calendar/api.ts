import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useRealtimeRefresh } from '@/lib/realtime'
import type { Day } from '@/features/chores/recurrence'
import type { EventRepeat, EventTiming } from './recurrence'
import type { FamilyMember } from '@/features/family/api'
import type { ItemType } from '@/features/family/types'

export interface FamilyEvent extends EventTiming {
  id: string
  title: string
  notes: string | null
  location: string | null
  emoji: string | null
  start_time: string | null
  end_time: string | null
  member_ids: string[]
  remind_minutes: number | null
  type_id: string | null
  weekdays: number[]
}

export type EventDraft = Omit<FamilyEvent, 'id'>

const COLS = 'id, title, notes, location, emoji, start_date, start_time, end_date, end_time, repeat_kind, repeat_until, member_ids, remind_minutes, type_id, weekdays'

/** Todos los eventos que pueden caer en [from, to]: los que empiezan dentro y los que se repiten. */
export const useEvents = (hid: string | undefined, from: Day, to: Day) =>
  useQuery({
    queryKey: ['events', hid, from, to],
    enabled: !!hid,
    // Al cambiar de mes se sigue viendo el anterior mientras llega el nuevo (sin parpadeo)
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<FamilyEvent[]> => {
      const { data, error } = await supabase
        .from('events')
        .select(COLS)
        .eq('household_id', hid!)
        .lte('start_date', to)
        .or(`repeat_kind.neq.none,start_date.gte.${from},end_date.gte.${from}`)
        .order('start_time', { nullsFirst: true })
      if (error) throw error
      return (data as FamilyEvent[]).map((e) => ({ ...e, start_time: e.start_time?.slice(0, 5) ?? null, end_time: e.end_time?.slice(0, 5) ?? null }))
    },
  })

export function useEventsRealtime(hid: string | undefined) {
  // Sin filtro para recibir también los borrados; RLS limita lo que llega
  useRealtimeRefresh('events', [{ table: 'events' }, { table: 'event_types', filter: `household_id=eq.${hid}` }], [['events', hid], ['event_types', hid]], !!hid)
}

export function useSaveEvent(hid: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, draft }: { id?: string; draft: EventDraft }) => {
      const row = {
        ...draft,
        title: draft.title.trim(),
        notes: draft.notes?.trim() || null,
        location: draft.location?.trim() || null,
        // Solo los de todo el día que no se repiten pueden durar varios días (es lo que deja elegir la hoja)
        end_date: !draft.start_time && draft.repeat_kind === 'none' && draft.end_date && draft.end_date > draft.start_date ? draft.end_date : null,
        end_time: draft.start_time ? draft.end_time : null,
        repeat_until: draft.repeat_kind === 'none' ? null : draft.repeat_until,
        weekdays: draft.repeat_kind === 'weekly' ? draft.weekdays : [],
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid',
      }
      const { error } = id ? await supabase.from('events').update(row).eq('id', id) : await supabase.from('events').insert({ ...row, household_id: hid })
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['events', hid] }),
  })
}

export function useDeleteEvent(hid: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('events').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['events', hid] }),
  })
}

export const REMINDERS: { value: number | null; label: string }[] = [
  { value: null, label: 'Sin aviso' },
  { value: 0, label: 'A la hora' },
  { value: 15, label: '15 min antes' },
  { value: 60, label: '1 hora antes' },
  { value: 1440, label: '1 día antes' },
]

export type { EventRepeat }

const BRAND = '#c2412a'

/** Color de un evento: el de su tipo; si no tiene, el de su persona (si es de una sola); si no, el de la app. */
export const eventColor = (e: Pick<FamilyEvent, 'member_ids' | 'type_id'>, byId: Map<string, FamilyMember>, typesById?: Map<string, ItemType>) =>
  (e.type_id && typesById?.get(e.type_id)?.color) || (e.member_ids.length === 1 && byId.get(e.member_ids[0])?.color) || BRAND

export const byTime = (a: FamilyEvent, b: FamilyEvent) => (a.start_time ?? '').localeCompare(b.start_time ?? '')
