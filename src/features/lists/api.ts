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
  added_by: string | null
  ingredient: { name: string; icon: string | null; category_id: number; default_unit: string | null } | null
}

const ITEM_SELECT =
  'id, list_id, ingredient_id, custom_name, category_id, quantity, unit_code, note, is_checked, checked_at, created_at, added_by, ingredient:ingredients(name, icon, category_id, default_unit)'
/** Listas activas de los hogares del usuario, con el número de artículos pendientes. */
/** Listas del hogar que estoy usando (si alguien está en varios hogares, solo las de ese). */
export async function fetchLists(): Promise<ListSummary[]> {
  const { data: auth } = await supabase.auth.getUser()
  const { data: me } = auth.user ? await supabase.from('profiles').select('default_household_id').eq('id', auth.user.id).maybeSingle() : { data: null }
  let query = supabase
    .from('lists')
    .select('id, household_id, name, emoji, is_default, list_items(count)')
    .is('archived_at', null)
  if (me?.default_household_id) query = query.eq('household_id', me.default_household_id)
  const { data, error } = await query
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
    .select('id, household_id, name, emoji, is_default')
    .eq('id', listId)
    .single()
  if (error) throw error
  return data as { id: string; household_id: string; name: string; emoji: string | null; is_default: boolean }
}

/** Borrar una lista: deja de verse en todos los móviles (se archiva; lo comprado sigue en la despensa). */
export async function deleteList(listId: string) {
  const { error } = await supabase.from('lists').update({ archived_at: new Date().toISOString() }).eq('id', listId)
  if (error) throw error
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

/** Pendientes + lo comprado en los últimos 60 días (para "utilizados recientemente"). */
export async function fetchListItems(listId: string): Promise<ListItem[]> {
  const since = new Date(Date.now() - 60 * 24 * 3600_000).toISOString()
  const [pending, bought] = await Promise.all([
    supabase.from('list_items').select(ITEM_SELECT).eq('list_id', listId).eq('is_checked', false).order('created_at'),
    supabase
      .from('list_items')
      .select(ITEM_SELECT)
      .eq('list_id', listId)
      .eq('is_checked', true)
      .gte('checked_at', since)
      .order('checked_at', { ascending: false })
      .limit(200),
  ])
  if (pending.error) throw pending.error
  if (bought.error) throw bought.error
  return [...(pending.data ?? []), ...(bought.data ?? [])] as unknown as ListItem[]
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
  /** Solo para pintar la tarjeta al momento, antes de que responda el servidor */
  preview?: { name: string; icon: string | null; category_id: number | null; default_unit?: string | null }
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
export const itemIcon = (item: ListItem) => item.ingredient?.icon ?? null
export const itemCategoryId = (item: ListItem) => item.category_id ?? item.ingredient?.category_id ?? null

/** Clave para reconocer el mismo artículo aunque sea texto libre. */
export const itemKey = (item: Pick<ListItem, 'ingredient_id' | 'custom_name'>) =>
  item.ingredient_id ?? `txt:${(item.custom_name ?? '').trim().toLowerCase()}`

export interface CatalogIngredient {
  id: string
  name: string
  icon: string | null
  category_id: number
  default_unit: string | null
  aliases: string[]
}

/** Catálogo completo visible para el hogar (común + propios). */
export async function fetchCatalog(): Promise<CatalogIngredient[]> {
  // El servidor devuelve como mucho 1000 filas por consulta: se pide por páginas
  const PAGE = 1000
  const out: CatalogIngredient[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('ingredients')
      .select('id, name, icon, category_id, default_unit, aliases:ingredient_aliases(alias)')
      .order('name')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    const rows = data as unknown as (Omit<CatalogIngredient, 'aliases'> & { aliases: { alias: string }[] | null })[]
    out.push(...rows.map((r) => ({ ...r, aliases: (r.aliases ?? []).map((a) => a.alias) })))
    if (data.length < PAGE) return out
  }
}
