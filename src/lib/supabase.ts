import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY (copia .env.example a .env.local)')
}

// Cliente único para toda la app. Al ser una web estática (GitHub Pages),
// todo se hace desde el navegador y la seguridad la ponen las políticas RLS.
export const supabase = createClient(url, anonKey, {
  auth: {
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

/** URL absoluta de la app, usada como destino del enlace mágico. */
export const appUrl = () => new URL(import.meta.env.BASE_URL, window.location.origin).toString()
