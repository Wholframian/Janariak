import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Day } from '@/features/chores/recurrence'

export type Slot = 'desayuno' | 'comida' | 'merienda' | 'cena'
export const SLOTS: { key: Slot; label: string }[] = [
  { key: 'comida', label: 'Comida' },
  { key: 'cena', label: 'Cena' },
]

export interface MealEntry {
  id: string
  day: Day
  slot: Slot
  recipe_id: string | null
  title: string
  servings: number | null
  added_to_list: boolean
  recipe: { emoji: string | null; method: string } | null
}

const key = (hid: string | undefined, from: Day) => ['meal-plan', hid, from] as const

export const useMealPlan = (hid: string | undefined, from: Day, to: Day) =>
  useQuery({
    queryKey: key(hid, from),
    enabled: !!hid,
    queryFn: async (): Promise<MealEntry[]> => {
      const { data, error } = await supabase
        .from('meal_plan')
        .select('id, day, slot, recipe_id, title, servings, added_to_list, recipe:recipes(emoji, method)')
        .eq('household_id', hid!)
        .gte('day', from)
        .lte('day', to)
        .order('created_at')
      if (error) throw error
      return data as unknown as MealEntry[]
    },
  })

export function useMealPlanRealtime(hid: string | undefined) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!hid) return
    const refresh = () => qc.invalidateQueries({ queryKey: ['meal-plan', hid] })
    const channel = supabase
      .channel(`meal-plan:${hid}`)
      // Sin filtro para recibir también los borrados; RLS limita lo que llega
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_plan' }, refresh)
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [hid, qc])
}

export function useAddMeal(hid: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (m: { day: Day; slot: Slot; title: string; recipe_id: string | null; servings?: number | null }) => {
      const { error } = await supabase.from('meal_plan').insert({ ...m, household_id: hid })
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['meal-plan', hid] }),
  })
}

export function useMoveMeal(hid: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, day, slot }: { id: string; day: Day; slot: Slot }) => {
      const { error } = await supabase.from('meal_plan').update({ day, slot }).eq('id', id)
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['meal-plan', hid] }),
  })
}

export function useRemoveMeal(hid: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('meal_plan').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['meal-plan', hid] }),
  })
}

export async function addPlanToList(listId: string, from: Day, to: Day): Promise<number> {
  const { data, error } = await supabase.rpc('add_meal_plan_to_list', { p_list_id: listId, p_from: from, p_to: to })
  if (error) throw error
  return data as number
}
