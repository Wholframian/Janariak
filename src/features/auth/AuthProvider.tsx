import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

interface AuthState {
  session: Session | null
  loading: boolean
}

const AuthContext = createContext<AuthState>({ session: null, loading: true })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true })
  const qc = useQueryClient()
  const userId = useRef<string | null | undefined>(undefined)

  useEffect(() => {
    const apply = (session: Session | null) => {
      // Al cerrar sesión o entrar con otra cuenta en el mismo móvil, fuera lo que se había
      // cargado de la anterior (perfil, hogar, listas…): si no, se veía su nombre y su hogar.
      const id = session?.user.id ?? null
      if (userId.current !== undefined && userId.current !== id) qc.clear()
      userId.current = id
      setState({ session, loading: false })
    }
    supabase.auth.getSession().then(({ data }) => apply(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => apply(session))
    return () => data.subscription.unsubscribe()
  }, [qc])

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
