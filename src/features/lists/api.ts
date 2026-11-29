import { supabase } from '@/lib/supabase'

export interface ListSummary {
  id: string
  name: string
  emoji: string | null
  is_default: boolean
  pending: number
}

/** Listas activas de los hogares del usuario, con el número de artículos pendientes. */
export async function fetchLists(): Promise<ListSummary[]> {
  const { data, error } = await supabase
    .from('lists')
    .select('id, name, emoji, is_default, list_items(count)')
    .is('archived_at', null)
    .eq('list_items.is_checked', false)
    .order('is_default', { ascending: false })
    .order('created_at')
  if (error) throw error
  return (data ?? []).map((l) => ({
    id: l.id,
    name: l.name,
    emoji: l.emoji,
    is_default: l.is_default,
    pending: (l.list_items as unknown as { count: number }[])[0]?.count ?? 0,
  }))
}
