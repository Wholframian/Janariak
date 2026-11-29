import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Unit } from '@/lib/units'

export interface Category {
  id: number
  slug: string
  name: string
  color: string
  icon: string
  sort_order: number
}

export interface IngredientHit {
  id: string
  name: string
  category_id: number
  icon: string | null
  default_unit: string | null
  score: number
}

async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from('categories').select('*').order('sort_order')
  if (error) throw error
  return data as Category[]
}

async function fetchUnits(): Promise<(Unit & { name: string })[]> {
  const { data, error } = await supabase.from('units').select('code, name, kind, to_base').order('code')
  if (error) throw error
  return data as (Unit & { name: string })[]
}

/** El catálogo cambia muy poco: se carga una vez por sesión. */
export const useCategories = () =>
  useQuery({ queryKey: ['categories'], queryFn: fetchCategories, staleTime: Infinity })

export const useUnits = () => useQuery({ queryKey: ['units'], queryFn: fetchUnits, staleTime: Infinity })

export async function searchIngredients(q: string, householdId: string): Promise<IngredientHit[]> {
  const { data, error } = await supabase.rpc('search_ingredients', {
    p_q: q,
    p_household_id: householdId,
    p_limit: 12,
  })
  if (error) throw error
  return data as IngredientHit[]
}
