import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { addItem, deleteItem, fetchListItems, setChecked, updateItem, type AddItemInput, type ListItem } from './api'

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

export function useAddItem(listId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: Omit<AddItemInput, 'listId'>) => addItem({ ...input, listId }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: listItemsKey(listId) })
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
