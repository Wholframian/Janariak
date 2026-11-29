import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { fetchLists } from './api'
import { FullScreenSpinner } from '@/components/FullScreenSpinner'

export function ListsPage() {
  const { data, isPending, error } = useQuery({ queryKey: ['lists'], queryFn: fetchLists })

  if (isPending) return <FullScreenSpinner />
  if (error)
    return (
      <p role="alert" className="mt-8 text-center text-red-700">
        No se pudieron cargar las listas: {error.message}
      </p>
    )

  return (
    <section className="flex flex-col gap-3">
      <h1 className="text-2xl font-bold">Tus listas</h1>
      <ul className="flex flex-col gap-2">
        {data.map((list) => (
          <li key={list.id}>
            <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
              <span className="text-2xl" aria-hidden>
                {list.emoji ?? '📝'}
              </span>
              <div className="flex-1">
                <p className="font-semibold">{list.name}</p>
                <p className="text-sm text-stone-500">
                  {list.pending === 0 ? 'Nada pendiente' : `${list.pending} pendiente${list.pending === 1 ? '' : 's'}`}
                </p>
              </div>
              <ChevronRight className="size-5 text-stone-400" />
            </div>
          </li>
        ))}
      </ul>
      <p className="text-sm text-stone-500">Las tarjetas por categoría llegan en la Fase 1.</p>
    </section>
  )
}
