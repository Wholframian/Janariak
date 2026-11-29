import type { ReactNode } from 'react'

export function ComingSoon({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="rounded-2xl bg-white p-6 text-stone-600 shadow-sm ring-1 ring-stone-200">{children}</div>
    </section>
  )
}
