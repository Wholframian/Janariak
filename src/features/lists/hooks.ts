import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { addItem, deleteItem, fetchListItems, itemKey, setChecked, updateItem, type AddItemInput, type ListItem } from './api'

export const listItemsKey = (listId: string) => ['list-items', listId] as const

export const useListItems = (listId: string) =>
  useQuery({ queryKey: listItemsKey(listId), queryFn: () => fetchListItems(listId) })

/** Mantiene la lista sincronizada entre dispositivos (Supabase Realtime). */
export function useListRealtime(listId: string) {
  const qc = useQueryClient()
  useEffect(() => {
    const refresh = () => {
      qc.invalidateQueries({ queryKey: listItemsKey(listId) })
      qc.invalidateQueries({ queryKey: ['lists'] })
    }
    const channel = supabase
      .channel(`list:${listId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'list_items', filter: `list_id=eq.${listId}` }, refresh)
      .subscribe()
    // Al volver a la app (p. ej. tras bloquear el móvil) refrescamos por si se perdió algún evento
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(channel)
    }
  }, [listId, qc])
}

/** Marcar o desmarcar como comprado, con respuesta inmediata en pantalla. */
export function useToggleItem(listId: string) {
  const qc = useQueryClient()
  const key = listItemsKey(listId)
  return useMutation({
    mutationFn: ({ id, checked }: { id: string; checked: boolean }) => setChecked(id, checked),
    onMutate: async ({ id, checked }) => {
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<ListItem[]>(key)
      qc.setQueryData<ListItem[]>(key, (items) =>
        items?.map((it) =>
          it.id === id ? { ...it, is_checked: checked, checked_at: checked ? new Date().toISOString() : null } : it,
        ),
      )
      return { previous }
    },
    onError: (_err, _vars, ctx) => ctx?.previous && qc.setQueryData(key, ctx.previous),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: key })
      qc.invalidateQueries({ queryKey: ['lists'] })
    },
  })
}

/** Añadir (o volver a añadir) un artículo; si viene `preview`, aparece arriba al instante. */
export function useAddItem(listId: string) {
  const qc = useQueryClient()
  const key = listItemsKey(listId)
  return useMutation({
    // addItem ignora `preview`: solo sirve para la vista optimista
    mutationFn: (input: Omit<AddItemInput, 'listId'>) => addItem({ ...input, listId }),
    onMutate: async (input) => {
      if (!input.preview) return {}
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<ListItem[]>(key)
      const me = qc.getQueryData<{ id: string }>(['profile'])?.id ?? null
      const k = itemKey({ ingredient_id: input.ingredientId ?? null, custom_name: input.customName ?? null })
      qc.setQueryData<ListItem[]>(key, (items = []) => {
        if (items.some((it) => !it.is_checked && itemKey(it) === k)) return items
        const now = new Date().toISOString()
        const temp: ListItem = {
          id: `tmp-${now}-${k}`,
          list_id: listId,
          ingredient_id: input.ingredientId ?? null,
          custom_name: input.ingredientId ? null : (input.customName ?? null),
          category_id: null,
          quantity: input.quantity ?? null,
          unit_code: input.unit ?? null,
          note: input.note ?? null,
          is_checked: false,
          checked_at: null,
          created_at: now,
          added_by: me,
          ingredient: input.ingredientId
            ? {
                name: input.preview!.name,
                icon: input.preview!.icon,
                category_id: input.preview!.category_id ?? 0,
                default_unit: input.preview!.default_unit ?? null,
              }
            : null,
        }
        return [...items, temp]
      })
      return { previous }
    },
    onError: (_err, _vars, ctx) => ctx?.previous && qc.setQueryData(key, ctx.previous),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: key })
      qc.invalidateQueries({ queryKey: ['lists'] })
    },
  })
}

export function useUpdateItem(listId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...patch }: Pick<ListItem, 'id' | 'quantity' | 'unit_code' | 'note'>) => updateItem(id, patch),
    onSettled: () => qc.invalidateQueries({ queryKey: listItemsKey(listId) }),
  })
}

export function useDeleteItem(listId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteItem(id),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: listItemsKey(listId) })
      qc.invalidateQueries({ queryKey: ['lists'] })
    },
  })
}
