import { NavLink } from 'react-router'

const LINKS = [
  { to: '/comidas', label: '🗓️ Plan' },
  { to: '/recetas', label: '📖 Recetas' },
  { to: '/despensa', label: '🥫 Despensa' },
]

/** En el móvil, Plan, Recetas y Despensa comparten la pestaña «Comidas». */
export function ComidasNav() {
  return (
    <nav className="-mb-1 flex gap-1.5 md:hidden" aria-label="Comidas">
      {LINKS.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          end={l.to === '/comidas'}
          className={({ isActive }) =>
            `rounded-full px-3.5 py-1.5 text-sm font-semibold transition active:scale-95 ${
              isActive ? 'bg-stone-900 text-white' : 'bg-white text-stone-600 ring-1 ring-stone-200'
            }`
          }
        >
          {l.label}
        </NavLink>
      ))}
    </nav>
  )
}
