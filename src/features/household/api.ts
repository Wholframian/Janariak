import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export interface Profile {
  id: string
  display_name: string
  default_household_id: string | null
}

export interface Member {
  user_id: string
  role: 'owner' | 'member'
  profile: { display_name: string } | null
}

async function fetchMyProfile(): Promise<Profile> {
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) throw new Error('Sin sesión')
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, default_household_id')
    .eq('id', auth.user.id)
    .single()
  if (error) throw error
  return data as Profile
}

export const useProfile = () => useQuery({ queryKey: ['profile'], queryFn: fetchMyProfile, staleTime: 5 * 60_000 })

export async function fetchHousehold(householdId: string) {
  const { data, error } = await supabase
    .from('households')
    .select('id, name, household_members(user_id, role, profile:profiles(display_name))')
    .eq('id', householdId)
    .single()
  if (error) throw error
  return data as unknown as { id: string; name: string; household_members: Member[] }
}

export async function createInvite(householdId: string): Promise<string> {
  const { data, error } = await supabase
    .from('household_invites')
    .insert({ household_id: householdId })
    .select('code')
    .single()
  if (error) throw error
  return data.code as string
}

export async function acceptInvite(code: string): Promise<string> {
  const { data, error } = await supabase.rpc('accept_invite', { p_code: code })
  if (error) throw error
  return data as string
}
