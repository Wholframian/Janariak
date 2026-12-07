import type { Method } from '@/features/recipes/api'
import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export interface PantryItem {
  id: string
  ingredient_id: string
  quantity: number | null
  unit_code: string | null
  expires_on: string | null
  updated_at: string
  ingredient: { name: string; icon: string | null; category_id: number; default_unit: string | null }
}

export const pantryKey = (householdId: string | undefined) => ['pantry', householdId] as const

export async function fetchPantry(householdId: string): Promise<PantryItem[]> {
  const { data, error } = await supabase
    .from('pantry_items')
    .select('id, ingredient_id, quantity, unit_code, expires_on, updated_at, ingredient:ingredients(name, icon, category_id, default_unit)')
    .eq('household_id', householdId)
    .or('quantity.is.null,quantity.gt.0')
  if (error) throw error
  return data as unknown as PantryItem[]
}

/** Guarda lo que hay en casa de un ingrediente (sustituye la cantidad). */
export async function setPantryItem(householdId: string, ingredientId: string, quantity: number | null, unit: string | null) {
  const { error } = await supabase
    .from('pantry_items')
    .upsert(
      { household_id: householdId, ingredient_id: ingredientId, quantity, unit_code: unit },
      { onConflict: 'household_id,ingredient_id' },
    )
  if (error) throw error
}

export async function removePantryItem(id: string) {
  const { error } = await supabase.from('pantry_items').delete().eq('id', id)
  if (error) throw error
}

export const usePantry = (householdId: string | undefined) =>
  useQuery({ queryKey: pantryKey(householdId), queryFn: () => fetchPantry(householdId!), enabled: !!householdId })

/** La despensa es compartida: se refresca cuando otra persona del hogar cambia algo. */
export function usePantryRealtime(householdId: string | undefined) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!householdId) return
    const refresh = () => {
      qc.invalidateQueries({ queryKey: pantryKey(householdId) })
      qc.invalidateQueries({ queryKey: ['suggestions'] })
    }
    const channel = supabase
      .channel(`pantry:${householdId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pantry_items', filter: `household_id=eq.${householdId}` }, refresh)
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [householdId, qc])
}

export interface Suggestion {
  recipe_id: string
  title: string
  image_path: string | null
  total_minutes: number
  required_count: number
  have_count: number
  missing_count: number
  coverage: number
  missing_ingredient_ids: string[]
  method: Method
  emoji: string | null
}

export async function fetchSuggestions(householdId: string, countPendingList: boolean): Promise<Suggestion[]> {
  const { data, error } = await supabase.rpc('suggest_recipes', {
    p_household_id: householdId,
    p_max_missing: 3,
    p_count_pending_list: countPendingList,
    p_limit: 30,
  })
  if (error) throw error
  return data as Suggestion[]
}
