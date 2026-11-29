import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { Mail, ShoppingBasket } from 'lucide-react'
import { appUrl, supabase } from '@/lib/supabase'
import { useAuth } from './AuthProvider'

type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent'; email: string } | { kind: 'error'; message: string }

export function LoginPage() {
  const { session } = useAuth()
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  if (session) return <Navigate to="/" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setStatus({ kind: 'sending' })
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: appUrl() },
    })
    setStatus(error ? { kind: 'error', message: error.message } : { kind: 'sent', email })
  }

  return (
    <main className="mx-auto flex min-h-full max-w-sm flex-col justify-center gap-8 px-6 py-12">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-brand-700 text-white shadow-sm">
          <ShoppingBasket className="size-9" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Janariak</h1>
        <p className="text-stone-600">Tu lista de la compra, tus recetas y tu cocina, conectadas.</p>
      </div>

      {status.kind === 'sent' ? (
        <div className="rounded-2xl bg-brand-50 p-5 text-center text-brand-800">
          <p className="font-semibold">Revisa tu correo</p>
          <p className="mt-1 text-sm">
            Te hemos enviado un enlace a <strong>{status.email}</strong>. Ábrelo en este dispositivo para entrar.
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <label htmlFor="email" className="text-sm font-medium text-stone-700">
            Correo electrónico
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@correo.com"
            className="rounded-xl border border-stone-300 bg-white px-4 py-3 text-base outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
          />
          <button
            type="submit"
            disabled={status.kind === 'sending'}
            className="flex items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-3 font-semibold text-white transition hover:bg-brand-800 disabled:opacity-60"
          >
            <Mail className="size-5" />
            {status.kind === 'sending' ? 'Enviando…' : 'Entrar con enlace mágico'}
          </button>
          {status.kind === 'error' && (
            <p role="alert" className="text-sm text-red-700">
              No se pudo enviar el enlace: {status.message}
            </p>
          )}
        </form>
      )}
    </main>
  )
}
