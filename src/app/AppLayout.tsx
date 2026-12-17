import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { CalendarDays, ChefHat, House, ListChecks, ListTodo, LogOut, Package, Sun, UtensilsCrossed } from 'lucide-react'
import { supabase } from '@/lib/supabase'

const isComidas = (p: string) => p.startsWith('/comidas') || p.startsWith('/recetas') || p.startsWith('/despensa')

/** Barra inferior del móvil: Plan, Recetas y Despensa van juntas en «Comidas». */
const tabs = [
  { to: '/', label: 'Hoy', icon: Sun, match: (p: string) => p === '/' },
  { to: '/tareas', label: 'Tareas', icon: ListTodo, match: (p: string) => p.startsWith('/tareas') },
  { to: '/calendario', label: 'Calendario', icon: CalendarDays, match: (p: string) => p.startsWith('/calendario') },
  { to: '/comidas', label: 'Comidas', icon: UtensilsCrossed, match: isComidas },
  { to: '/listas', label: 'Compra', icon: ListChecks, match: (p: string) => p.startsWith('/listas') },
]
/** Menú lateral (tablet y ordenador): todo a la vista. */
const sideTabs = [
  ...tabs.slice(0, 3),
  { to: '/comidas', label: 'Plan de comidas', icon: UtensilsCrossed, match: (p: string) => p.startsWith('/comidas') },
  { to: '/recetas', label: 'Recetas', icon: ChefHat, match: (p: string) => p.startsWith('/recetas') },
  { to: '/despensa', label: 'Despensa', icon: Package, match: (p: string) => p.startsWith('/despensa') },
  tabs[4],
]
const home = { to: '/hogar', label: 'Mi hogar', icon: House, match: (p: string) => p.startsWith('/hogar') }

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-brand-800">
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-7" />
      Janariak
    </Link>
  )
}

export function AppLayout() {
  const { pathname } = useLocation()
  const signOut = () => supabase.auth.signOut()

  return (
    <div className="flex h-full">
      {/* Menú lateral: tablets en horizontal y ordenadores */}
      <aside className="hidden w-60 shrink-0 flex-col gap-1 border-r border-stone-200 bg-white px-3 pb-4 pt-[max(env(safe-area-inset-top),1.25rem)] md:flex lg:w-64">
        <div className="mb-4 px-3">
          <Logo />
        </div>
        {[...sideTabs, home].map(({ to, label, icon: Icon, match }) => {
          const active = match(pathname)
          return (
            <NavLink
              key={to}
              to={to}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition ${
                active ? 'bg-brand-50 text-brand-800' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </NavLink>
          )
        })}
        <button
          type="button"
          onClick={signOut}
          className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
        >
          <LogOut className="size-5" aria-hidden /> Cerrar sesión
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Cabecera en móvil */}
        <header className="flex items-center justify-between px-4 pb-2 pt-[max(env(safe-area-inset-top),0.75rem)] md:hidden">
          <Logo />
          <div className="flex items-center gap-1">
            <Link to="/hogar" className="rounded-full p-2.5 text-stone-500 transition hover:bg-stone-200 active:scale-95" aria-label="Mi hogar" title="Mi hogar">
              <House className="size-5" />
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="rounded-full p-2.5 text-stone-500 transition hover:bg-stone-200 active:scale-95"
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
              <LogOut className="size-5" />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto overscroll-contain scroll-smooth px-4 pb-4 md:px-8 md:pt-[max(env(safe-area-inset-top),1.5rem)]">
          <div key={pathname.split('/')[1]} className="page-in mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>

        {/* Barra inferior en móvil */}
        <nav className="grid grid-cols-5 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
          {tabs.map(({ to, label, icon: Icon, match }) => {
            const active = match(pathname)
            return (
              <NavLink
                key={to}
                to={to}
                className={`flex flex-col items-center gap-0.5 py-2 text-xs font-medium transition active:scale-95 ${active ? 'text-brand-700' : 'text-stone-500'}`}
              >
                <span className={`flex h-7 w-12 items-center justify-center rounded-full transition ${active ? 'bg-brand-100' : ''}`}>
                  <Icon className="size-5" aria-hidden />
                </span>
                {label}
              </NavLink>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
