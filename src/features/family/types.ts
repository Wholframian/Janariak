import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

/** Tipos configurables por el hogar: de tarea (chore_types) o de evento (event_types). */
export type TypeTable = 'chore_types' | 'event_types'

export interface ItemType {
  id: string
  name: string
  emoji: string
  color: string
  position: number
}

export type TypeDraft = Pick<ItemType, 'name' | 'emoji' | 'color'>

export const useTypes = (table: TypeTable, hid: string | undefined) =>
  useQuery({
    queryKey: [table, hid],
    enabled: !!hid,
    queryFn: async (): Promise<ItemType[]> => {
      const { data, error } = await supabase
        .from(table)
        .select('id, name, emoji, color, position')
        .eq('household_id', hid!)
        .eq('archived', false)
        .order('position')
        .order('created_at')
      if (error) throw error
      return data as ItemType[]
    },
  })

export function useSaveType(table: TypeTable, hid: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, draft, position }: { id?: string; draft: TypeDraft; position?: number }) => {
      const row = { ...draft, name: draft.name.trim() }
      const { error } = id
        ? await supabase.from(table).update(row).eq('id', id)
        : await supabase.from(table).insert({ ...row, household_id: hid, position: position ?? 99 })
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [table, hid] }),
  })
}

export function useArchiveType(table: TypeTable, hid: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from(table).update({ archived: true }).eq('id', id)
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [table, hid] }),
  })
}
