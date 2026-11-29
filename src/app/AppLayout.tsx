import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { ChefHat, House, ListChecks, LogOut, Package } from 'lucide-react'
import { supabase } from '@/lib/supabase'

const tabs = [
  { to: '/', label: 'Listas', icon: ListChecks, end: true },
  { to: '/recetas', label: 'Recetas', icon: ChefHat, end: false },
  { to: '/despensa', label: 'Despensa', icon: Package, end: false },
]

export function AppLayout() {
  const { pathname } = useLocation()
  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col">
      <header className="flex items-center justify-between px-4 pb-2 pt-[max(env(safe-area-inset-top),1rem)]">
        <span className="text-lg font-bold text-brand-800">Janariak</span>
        <div className="flex items-center gap-1">
        <Link to="/hogar" className="rounded-full p-2 text-stone-500 hover:bg-stone-200" aria-label="Mi hogar" title="Mi hogar">
          <House className="size-5" />
        </Link>
        <button
          type="button"
          onClick={() => supabase.auth.signOut()}
          className="rounded-full p-2 text-stone-500 hover:bg-stone-200"
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
        >
          <LogOut className="size-5" />
        </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 pb-4">
        <Outlet />
      </main>

      <nav className="grid grid-cols-3 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]">
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-2 text-xs font-medium ${
                isActive || (to === '/' && pathname.startsWith('/listas')) ? 'text-brand-700' : 'text-stone-500'
              }`
            }
          >
            <Icon className="size-6" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
