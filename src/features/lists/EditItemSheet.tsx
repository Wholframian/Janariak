import { useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { BottomSheet } from '@/components/BottomSheet'
import { useUnits } from '@/features/catalog/api'
import { itemIcon, itemName, type ListItem } from './api'
import { useDeleteItem, useUpdateItem } from './hooks'

interface Props {
  item: ListItem | null
  listId: string
  onClose: () => void
}

export function EditItemSheet({ item, listId, onClose }: Props) {
  return (
    <BottomSheet open={item != null} onClose={onClose} title={item ? `${itemIcon(item) ?? ''} ${itemName(item)}`.trim() : ''}>
      {item && <EditForm key={item.id} item={item} listId={listId} onClose={onClose} />}
    </BottomSheet>
  )
}

function EditForm({ item, listId, onClose }: { item: ListItem; listId: string; onClose: () => void }) {
  const { data: units = [] } = useUnits()
  const update = useUpdateItem(listId)
  const remove = useDeleteItem(listId)
  const [quantity, setQuantity] = useState(item.quantity?.toString().replace('.', ',') ?? '')
  const [unit, setUnit] = useState(item.unit_code ?? item.ingredient?.default_unit ?? '')
  const [note, setNote] = useState(item.note ?? '')

  function save(e: FormEvent) {
    e.preventDefault()
    const q = quantity.trim() ? Number(quantity.replace(',', '.')) : null
    update.mutate(
      {
        id: item.id,
        quantity: q != null && Number.isFinite(q) && q > 0 ? q : null,
        unit_code: q != null && unit ? unit : null,
        note: note.trim() || null,
      },
      { onSuccess: onClose },
    )
  }

  const field = 'w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base outline-none focus:border-brand-600'

  return (
    <form onSubmit={save} className="flex flex-col gap-3 pb-2">
      <div className="grid grid-cols-2 gap-2">
        <label className="flex min-w-0 flex-col gap-1 text-sm font-medium text-stone-700">
          Cantidad
          <input inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="—" className={field} />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-sm font-medium text-stone-700">
          Unidad
          <select value={unit} onChange={(e) => setUnit(e.target.value)} className={field}>
            <option value="">—</option>
            {units.map((u) => (
              <option key={u.code} value={u.code}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
        Nota
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej.: sin lactosa, de la marca X" className={field} />
      </label>
      <div className="mt-1 flex gap-2">
        <button
          type="button"
          onClick={() => remove.mutate(item.id, { onSuccess: onClose })}
          className="flex items-center gap-2 rounded-xl px-4 py-3 font-semibold text-red-700 hover:bg-red-50"
        >
          <Trash2 className="size-5" /> Quitar
        </button>
        <button type="submit" disabled={update.isPending} className="flex-1 rounded-xl bg-brand-700 py-3 font-semibold text-white disabled:opacity-60">
          Guardar
        </button>
      </div>
    </form>
  )
}
