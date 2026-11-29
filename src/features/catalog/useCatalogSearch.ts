import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchCatalog, type CatalogIngredient } from '@/features/lists/api'
import { buildIndex, searchIndex } from '@/lib/search'

export const useCatalog = () => useQuery({ queryKey: ['catalog'], queryFn: fetchCatalog, staleTime: 10 * 60_000 })

/**
 * Búsqueda instantánea en el catálogo ya cargado (sin esperar al servidor).
 * Sin texto y con una sección elegida, devuelve todos los productos de esa sección.
 */
export function useCatalogSearch(query: string, categoryId: number | null, limit = 40) {
  const catalog = useCatalog()
  const index = useMemo(() => buildIndex(catalog.data ?? []), [catalog.data])
  const results = useMemo<CatalogIngredient[]>(() => {
    if (query.trim()) return searchIndex(index, query, { limit, categoryId })
    if (categoryId == null) return []
    return (catalog.data ?? []).filter((i) => i.category_id === categoryId)
  }, [index, query, categoryId, limit, catalog.data])
  return { results, ready: catalog.isSuccess, counts: useCounts(catalog.data) }
}

function useCounts(data: CatalogIngredient[] | undefined) {
  return useMemo(() => {
    const m = new Map<number, number>()
    for (const i of data ?? []) m.set(i.category_id, (m.get(i.category_id) ?? 0) + 1)
    return m
  }, [data])
}
