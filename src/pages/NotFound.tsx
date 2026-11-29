import { Link } from 'react-router'

export function NotFound() {
  return (
    <main className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-5xl">🥕</p>
      <h1 className="text-xl font-bold">Aquí no hay nada</h1>
      <Link to="/" className="font-semibold text-brand-700 underline">
        Volver a las listas
      </Link>
    </main>
  )
}
