import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronRight, Plus } from 'lucide-react'
import { createList, fetchLists } from './api'
import { useProfile } from '@/features/household/api'
import { useListsRealtime } from './hooks'
import { FullScreenSpinner } from '@/components/FullScreenSpinner'

const EMOJIS = ['🛒', '🥦', '🎉', '🏖️', '🍷', '🧹', '🎂', '🏕️']

export function ListsPage() {
  const { data, isPending, error } = useQuery({ queryKey: ['lists'], queryFn: fetchLists })
  const profile = useProfile()
  useListsRealtime(profile.data?.default_household_id ?? undefined)
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState(EMOJIS[1])

  const create = useMutation({
    mutationFn: () => createList(profile.data!.default_household_id!, name.trim(), emoji),
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ['lists'] })
      navigate(`/listas/${id}`)
    },
  })

  if (isPending) return <FullScreenSpinner />
  if (error)
    return (
      <p role="alert" className="mt-8 text-center text-red-700">
        No se pudieron cargar las listas: {error.message}
      </p>
    )

  function submit(e: FormEvent) {
    e.preventDefault()
    if (name.trim()) create.mutate()
  }

  return (
    <section className="flex flex-col gap-3">
      <h1 className="text-2xl font-bold">Tus listas</h1>
      <ul className="stagger grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {data.map((list) => (
          <li key={list.id}>
            <Link
              to={`/listas/${list.id}`}
              className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200 transition hover:ring-brand-500"
            >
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
            </Link>
          </li>
        ))}
      </ul>

      {creating ? (
        <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
          <div className="flex flex-wrap gap-1">
            {EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setEmoji(e)}
                className={`rounded-xl p-2 text-xl ${emoji === e ? 'bg-brand-100 ring-2 ring-brand-600' : 'hover:bg-stone-100'}`}
                aria-label={`Icono ${e}`}
                aria-pressed={emoji === e}
              >
                {e}
              </button>
            ))}
          </div>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre de la lista"
            className="rounded-xl border border-stone-300 px-3 py-2.5 text-base outline-none focus:border-brand-600"
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => setCreating(false)} className="rounded-xl px-4 py-2.5 font-semibold text-stone-600 hover:bg-stone-100">
              Cancelar
            </button>
            <button type="submit" disabled={!name.trim() || create.isPending} className="flex-1 rounded-xl bg-brand-700 py-2.5 font-semibold text-white disabled:opacity-60">
              Crear lista
            </button>
          </div>
          {create.error && <p className="text-sm text-red-700">No se pudo crear: {create.error.message}</p>}
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setCreating(true)}
          disabled={!profile.data?.default_household_id}
          className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 p-4 font-semibold text-stone-600 hover:border-brand-500 hover:text-brand-700"
        >
          <Plus className="size-5" /> Nueva lista
        </button>
      )}
    </section>
  )
}
