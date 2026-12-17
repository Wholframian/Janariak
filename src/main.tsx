import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { registerSW } from 'virtual:pwa-register'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { router } from '@/app/router'
import './index.css'

registerSW({ immediate: true })

// iPhone: al abrir el teclado iOS desplaza toda la página hacia arriba y, al cerrarlo,
// a veces la deja así (había que arrastrarla hacia abajo a mano). La app nunca se desplaza
// entera (solo su contenido), así que al cerrar el teclado se vuelve a colocar arriba.
const vv = window.visualViewport
if (vv) {
  let t: number | undefined
  const reset = () => {
    window.clearTimeout(t)
    t = window.setTimeout(() => {
      const keyboardOpen = window.innerHeight - vv.height > 80
      if (!keyboardOpen && (window.scrollY !== 0 || vv.offsetTop !== 0)) window.scrollTo(0, 0)
    }, 100)
  }
  vv.addEventListener('resize', reset)
  window.addEventListener('focusout', reset)
}

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
