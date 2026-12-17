import { useEffect, useRef } from 'react'
import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { supabase } from './supabase'

let seq = 0

/**
 * Refresca las consultas `keys` cuando otra persona del hogar cambia algo en `tables`
 * (Supabase Realtime) y al volver a la app (por si se perdió algún aviso con el móvil bloqueado).
 *
 * Cada pantalla abre su propio canal con un nombre único: si dos pantallas compartían nombre
 * (Hoy y Calendario usaban «events:<hogar>»), la que se abría reutilizaba el canal que la otra
 * estaba cerrando y se quedaba sin recibir cambios.
 */
export function useRealtimeRefresh(
  name: string,
  tables: { table: string; filter?: string; event?: 'INSERT' | 'UPDATE' | 'DELETE' }[],
  keys: QueryKey[],
  enabled = true,
) {
  const qc = useQueryClient()
  const keysRef = useRef(keys)
  keysRef.current = keys
  const spec = JSON.stringify(tables)

  useEffect(() => {
    if (!enabled) return
    let timer: number | undefined
    // Varios cambios seguidos (p. ej. añadir una receta a la lista) se juntan en un solo refresco
    const refresh = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => keysRef.current.forEach((queryKey) => qc.invalidateQueries({ queryKey })), 150)
    }
    let channel = supabase.channel(`${name}:${++seq}`)
    for (const t of JSON.parse(spec) as typeof tables)
      channel = channel.on('postgres_changes', { event: t.event ?? '*', schema: 'public', table: t.table, ...(t.filter ? { filter: t.filter } : {}) } as never, refresh)
    let joined = false
    channel.subscribe((status) => {
      if (status !== 'SUBSCRIBED') return
      // Al reconectar (cambio de red, vuelta del modo avión) se piden los datos otra vez
      if (joined) refresh()
      joined = true
    })
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(channel)
    }
  }, [name, spec, enabled, qc])
}
