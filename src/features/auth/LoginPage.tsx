import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { KeyRound, Mail, ShoppingBasket } from 'lucide-react'
import { appUrl, initialAuthError, supabase } from '@/lib/supabase'
import { useAuth } from './AuthProvider'

type Step = 'email' | 'code'

const inputClass =
  'rounded-xl border border-stone-300 bg-white px-4 py-3 text-base outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100'
const buttonClass =
  'flex items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-3 font-semibold text-white transition hover:bg-brand-800 disabled:opacity-60'

const ERRORS: Record<string, string> = {
  'Email link is invalid or has expired': 'El enlace ha caducado o ya se usó. Pide uno nuevo.',
  'Token has expired or is invalid': 'El código ha caducado o no es correcto. Pide uno nuevo.',
}
const translate = (message: string) => ERRORS[message] ?? message

export function LoginPage() {
  const { session } = useAuth()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(initialAuthError ? translate(initialAuthError) : null)

  if (session) return <Navigate to="/" replace />

  async function sendEmail(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: appUrl() },
    })
    setBusy(false)
    if (error) setError(translate(error.message))
    else setStep('code')
  }

  async function verifyCode(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    setBusy(false)
    if (error) setError(translate(error.message))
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

      {step === 'email' ? (
        <form onSubmit={sendEmail} className="flex flex-col gap-3">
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
            className={inputClass}
          />
          <button type="submit" disabled={busy} className={buttonClass}>
            <Mail className="size-5" />
            {busy ? 'Enviando…' : 'Recibir enlace y código'}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="flex flex-col gap-3">
          <div className="rounded-2xl bg-brand-50 p-4 text-sm text-brand-800">
            Te hemos enviado un correo a <strong>{email}</strong>. Pulsa el enlace, o escribe aquí el código que
            aparece en el correo. El código sirve también desde la app instalada.
          </div>
          <label htmlFor="code" className="text-sm font-medium text-stone-700">
            Código del correo
          </label>
          <input
            id="code"
            required
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6,10}"
            maxLength={10}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="123456"
            className={`${inputClass} text-center text-2xl tracking-[0.4em]`}
          />
          <button type="submit" disabled={busy || code.length < 6} className={buttonClass}>
            <KeyRound className="size-5" />
            {busy ? 'Comprobando…' : 'Entrar'}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep('email')
              setCode('')
              setError(null)
            }}
            className="text-sm font-medium text-brand-700 underline"
          >
            Usar otro correo o reenviar
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
    </main>
  )
}
