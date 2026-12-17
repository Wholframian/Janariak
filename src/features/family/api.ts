import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export interface FamilyMember {
  id: string
  household_id: string
  user_id: string | null
  name: string
  emoji: string
  color: string
  is_child: boolean
  position: number
}

export const FAMILY_COLORS = ['#E8664A', '#3B82C4', '#9B59B6', '#D4A017', '#16A085', '#C0397B', '#4caf50', '#F08A24']
export const FAMILY_EMOJIS = ['🙂', '😎', '👩', '👨', '👧', '👦', '👶', '🧒', '👵', '👴', '🦄', '🐱', '🐶', '🦊', '🐼', '🦖', '⚽', '🎸', '🌟', '🚀']

export const familyKey = (householdId: string | undefined) => ['family', householdId] as const

export async function fetchFamily(householdId: string): Promise<FamilyMember[]> {
  const { data, error } = await supabase
    .from('family_members')
    .select('id, household_id, user_id, name, emoji, color, is_child, position')
    .eq('household_id', householdId)
    .eq('archived', false)
    .order('position')
    .order('created_at')
  if (error) throw error
  return data as FamilyMember[]
}

export const useFamily = (householdId: string | undefined) =>
  useQuery({ queryKey: familyKey(householdId), queryFn: () => fetchFamily(householdId!), enabled: !!householdId })

export type FamilyDraft = Pick<FamilyMember, 'name' | 'emoji' | 'color' | 'is_child'>

export function useSaveFamilyMember(householdId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, draft, position }: { id?: string; draft: FamilyDraft; position?: number }) => {
      const row = { ...draft, name: draft.name.trim() }
      const { error } = id
        ? await supabase.from('family_members').update(row).eq('id', id)
        : await supabase.from('family_members').insert({ ...row, household_id: householdId, position: position ?? 99 })
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: familyKey(householdId) }),
  })
}

export function useArchiveFamilyMember(householdId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('family_members').update({ archived: true }).eq('id', id)
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: familyKey(householdId) }),
  })
}

/** Mantiene familia, tareas y tareas hechas al día en todos los móviles del hogar. */
export function useFamilyRealtime(householdId: string | undefined) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!householdId) return
    const refresh = () => {
      qc.invalidateQueries({ queryKey: familyKey(householdId) })
      qc.invalidateQueries({ queryKey: ['chores', householdId] })
      qc.invalidateQueries({ queryKey: ['chore-completions', householdId] })
      qc.invalidateQueries({ queryKey: ['family-points', householdId] })
    }
    const filter = `household_id=eq.${householdId}`
    const channel = supabase
      .channel(`family:${householdId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'family_members', filter }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chores', filter }, refresh)
      // Sin filtro: los borrados (desmarcar) no admiten filtro; RLS ya limita lo que llega
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chore_completions' }, refresh)
      .subscribe()
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(channel)
    }
  }, [householdId, qc])
}
