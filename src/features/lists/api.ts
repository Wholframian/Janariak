import { supabase } from '@/lib/supabase'

export interface ListSummary {
  id: string
  household_id: string
  name: string
  emoji: string | null
  is_default: boolean
  pending: number
}

export interface ListItem {
  id: string
  list_id: string
  ingredient_id: string | null
  custom_name: string | null
  category_id: number | null
  quantity: number | null
  unit_code: string | null
  note: string | null
  is_checked: boolean
  checked_at: string | null
  created_at: string
  ingredient: { name: string; icon: string | null; category_id: number; default_unit: string | null } | null
}

const ITEM_SELECT =
  'id, list_id, ingredient_id, custom_name, category_id, quantity, unit_code, note, is_checked, checked_at, created_at, ingredient:ingredients(name, icon, category_id, default_unit)'

/** Listas activas de los hogares del usuario, con el número de artículos pendientes. */
export async function fetchLists(): Promise<ListSummary[]> {
  const { data, error } = await supabase
    .from('lists')
    .select('id, household_id, name, emoji, is_default, list_items(count)')
    .is('archived_at', null)
    .eq('list_items.is_checked', false)
    .order('is_default', { ascending: false })
    .order('created_at')
  if (error) throw error
  return (data ?? []).map((l) => ({
    id: l.id,
    household_id: l.household_id,
    name: l.name,
    emoji: l.emoji,
    is_default: l.is_default,
    pending: (l.list_items as unknown as { count: number }[])[0]?.count ?? 0,
  }))
}

export async function fetchList(listId: string) {
  const { data, error } = await supabase
    .from('lists')
    .select('id, household_id, name, emoji')
    .eq('id', listId)
    .single()
  if (error) throw error
  return data as { id: string; household_id: string; name: string; emoji: string | null }
}

export async function createList(householdId: string, name: string, emoji: string | null) {
  const { data, error } = await supabase
    .from('lists')
    .insert({ household_id: householdId, name, emoji })
    .select('id')
    .single()
  if (error) throw error
  return data.id as string
}

/** Pendientes + comprados en las últimas 24 h (para "recientes"). */
export async function fetchListItems(listId: string): Promise<ListItem[]> {
  const since = new Date(Date.now() - 24 * 3600_000).toISOString()
  const { data, error } = await supabase
    .from('list_items')
    .select(ITEM_SELECT)
    .eq('list_id', listId)
    .or(`is_checked.eq.false,checked_at.gte.${since}`)
    .order('created_at')
  if (error) throw error
  return data as unknown as ListItem[]
}

export async function setChecked(itemId: string, isChecked: boolean) {
  const { error } = await supabase.from('list_items').update({ is_checked: isChecked }).eq('id', itemId)
  if (error) throw error
}

export interface AddItemInput {
  listId: string
  ingredientId?: string | null
  customName?: string | null
  quantity?: number | null
  unit?: string | null
  note?: string | null
}

export async function addItem(input: AddItemInput) {
  const { data, error } = await supabase.rpc('add_list_item', {
    p_list_id: input.listId,
    p_ingredient_id: input.ingredientId ?? null,
    p_custom_name: input.customName ?? null,
    p_quantity: input.quantity ?? null,
    p_unit_code: input.unit ?? null,
    p_note: input.note ?? null,
  })
  if (error) throw error
  return data
}

export async function updateItem(itemId: string, patch: Pick<ListItem, 'quantity' | 'unit_code' | 'note'>) {
  const { error } = await supabase.from('list_items').update(patch).eq('id', itemId)
  if (error) throw error
}

export async function deleteItem(itemId: string) {
  const { error } = await supabase.from('list_items').delete().eq('id', itemId)
  if (error) throw error
}

export const itemName = (item: ListItem) => item.ingredient?.name ?? item.custom_name ?? ''
export const itemIcon = (item: ListItem) => item.ingredient?.icon ?? '🛍️'
export const itemCategoryId = (item: ListItem) => item.category_id ?? item.ingredient?.category_id ?? null
