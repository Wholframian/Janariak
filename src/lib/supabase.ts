import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY (copia .env.example a .env.local)')
}

// Cliente único para toda la app. Al ser una web estática (GitHub Pages),
// todo se hace desde el navegador y la seguridad la ponen las políticas RLS.
// Flujo "implicit": el enlace del correo funciona aunque se abra en otro
// navegador (por ejemplo, el de la app de Gmail), cosa que PKCE no permite.
export const supabase = createClient(url, anonKey, {
  auth: {
    flowType: 'implicit',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

/** URL absoluta de la app, usada como destino del enlace mágico. */
export const appUrl = () => new URL(import.meta.env.BASE_URL, window.location.origin).toString()

/** Error de autenticación que Supabase deja en la URL al volver de un enlace caducado o no válido. */
export function readAuthErrorFromUrl(): string | null {
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search)
  const description = params.get('error_description')
  if (!description) return null
  window.history.replaceState(null, '', window.location.pathname)
  return description.replace(/\+/g, ' ')
}

/** Error leído una sola vez al cargar la app (antes de que el router cambie la URL). */
export const initialAuthError = readAuthErrorFromUrl()
