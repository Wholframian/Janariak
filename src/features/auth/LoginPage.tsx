import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import { KeyRound, LockKeyhole, UserPlus } from 'lucide-react'
import { initialAuthError, supabase } from '@/lib/supabase'
import { useAuth } from './AuthProvider'

// Entrar y crear cuenta solo con correo y contraseña. El código por correo
// queda únicamente para recuperar la contraseña, y se escribe dentro de la app.
type Mode = 'login' | 'signup' | 'forgot' | 'code' | 'newPassword'

const inputClass =
  'rounded-xl border border-stone-300 bg-white px-4 py-3 text-base outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100'
const buttonClass =
  'flex items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-3 font-semibold text-white transition hover:bg-brand-800 disabled:opacity-60'
const linkClass = 'text-sm font-medium text-brand-700 underline'

const ERRORS: Record<string, string> = {
  'Email link is invalid or has expired': 'El enlace ha caducado o ya se usó.',
  'Token has expired or is invalid': 'El código ha caducado o no es correcto. Pide uno nuevo.',
  'Invalid login credentials': 'El correo o la contraseña no son correctos.',
  'Email not confirmed': 'Este correo aún no está confirmado.',
  'User already registered': 'Ya existe una cuenta con este correo. Entra con tu contraseña.',
  'Password should be at least 6 characters.': 'La contraseña debe tener al menos 6 caracteres.',
  'New password should be different from the old password.': 'La contraseña nueva debe ser distinta de la anterior.',
}
const translate = (message: string) =>
  /rate limit/i.test(message)
    ? 'Se han enviado demasiados correos. Espera un rato y vuelve a probar.'
    : (ERRORS[message] ?? message)

export function LoginPage() {
  const { session } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(initialAuthError ? translate(initialAuthError) : null)

  // Tras recuperar con código hay sesión, pero primero se elige la contraseña nueva.
  if (session && mode !== 'newPassword' && mode !== 'code') return <Navigate to={from} replace />

  const go = (next: Mode) => {
    setMode(next)
    setPassword('')
    setCode('')
    setError(null)
  }

  async function run(action: () => Promise<string | null | void>) {
    setBusy(true)
    setError(null)
    try {
      const message = await action()
      if (message) setError(message)
    } catch (e) {
      setError(translate(e instanceof Error ? e.message : String(e)))
    } finally {
      setBusy(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const mail = email.trim()
    void run(async () => {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password })
        if (error) return translate(error.message)
      } else if (mode === 'signup') {
        // El nombre es el que verá la familia (avisos, listas, calendario); si no se pone, la parte del correo antes de la @
        const { data, error } = await supabase.auth.signUp({ email: mail, password, options: name.trim() ? { data: { name: name.trim() } } : undefined })
        if (error) return translate(error.message)
        if (data.session) return
        // Sin sesión: o el correo ya tenía cuenta, o Supabase pide confirmar el correo.
        const retry = await supabase.auth.signInWithPassword({ email: mail, password })
        if (!retry.error) return
        if (data.user && data.user.identities?.length === 0)
          return 'Ya existe una cuenta con este correo. Entra con tu contraseña o pulsa «¿Olvidaste la contraseña?».'
        return translate(retry.error.message)
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.signInWithOtp({ email: mail, options: { shouldCreateUser: false } })
        if (error) return translate(error.message)
        go('code')
      } else if (mode === 'code') {
        const { error } = await supabase.auth.verifyOtp({ email: mail, token: code.trim(), type: 'email' })
        if (error) return translate(error.message)
        go('newPassword')
      } else {
        const { error } = await supabase.auth.updateUser({ password })
        if (error) return translate(error.message)
        go('login')
      }
    })
  }

  const emailField = (
    <>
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
        placeholder="tu@gmail.com"
        className={inputClass}
      />
    </>
  )
  const passwordField = (isNew: boolean) => (
    <>
      <label htmlFor="password" className="text-sm font-medium text-stone-700">
        {mode === 'newPassword' ? 'Contraseña nueva' : 'Contraseña'}
      </label>
      <input
        id="password"
        type="password"
        required
        autoComplete={isNew ? 'new-password' : 'current-password'}
        minLength={isNew ? 6 : undefined}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder={isNew ? 'Mínimo 6 caracteres' : undefined}
        className={inputClass}
      />
    </>
  )

  return (
    <main className="mx-auto flex min-h-full max-w-sm flex-col justify-center gap-8 px-6 py-12">
      <div className="flex flex-col items-center gap-3 text-center">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-16 drop-shadow-sm" />
        <h1 className="text-3xl font-bold tracking-tight">Familia</h1>
        <p className="text-stone-600">Calendario, comidas y compra de toda la familia, en un solo sitio.</p>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3">
        {(mode === 'login' || mode === 'signup') && (
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-200/70 p-1 text-sm font-semibold" role="tablist">
            {(['login', 'signup'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => go(m)}
                className={`rounded-xl py-2 transition ${mode === m ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'}`}
              >
                {m === 'login' ? 'Entrar' : 'Crear cuenta'}
              </button>
            ))}
          </div>
        )}

        {mode === 'forgot' && (
          <p className="rounded-2xl bg-brand-50 p-4 text-sm text-brand-800">
            Te enviamos un código a tu correo. Escríbelo aquí mismo, en la app, y eliges una contraseña nueva.
          </p>
        )}
        {mode === 'code' && (
          <p className="rounded-2xl bg-brand-50 p-4 text-sm text-brand-800">
            Mira tu correo <strong>{email}</strong> y copia aquí el código de 6 cifras. No hace falta pulsar el enlace.
          </p>
        )}
        {mode === 'newPassword' && (
          <p className="rounded-2xl bg-brand-50 p-4 text-sm text-brand-800">Elige la contraseña con la que entrarás a partir de ahora.</p>
        )}

        {mode === 'signup' && (
          <>
            <label htmlFor="name" className="text-sm font-medium text-stone-700">
              Tu nombre
            </label>
            <input
              id="name"
              autoComplete="given-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder="Como te llama la familia"
              className={inputClass}
            />
          </>
        )}
        {mode !== 'code' && mode !== 'newPassword' && emailField}
        {(mode === 'login' || mode === 'signup' || mode === 'newPassword') && passwordField(mode !== 'login')}
        {mode === 'code' && (
          <input
            id="code"
            required
            aria-label="Código del correo"
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6,10}"
            maxLength={10}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="123456"
            className={`${inputClass} text-center text-2xl tracking-[0.4em]`}
          />
        )}

        <button type="submit" disabled={busy || (mode === 'code' && code.length < 6)} className={buttonClass}>
          {mode === 'signup' ? <UserPlus className="size-5" /> : mode === 'code' || mode === 'forgot' ? <KeyRound className="size-5" /> : <LockKeyhole className="size-5" />}
          {busy
            ? 'Un momento…'
            : { login: 'Entrar', signup: 'Crear cuenta', forgot: 'Enviarme un código', code: 'Comprobar código', newPassword: 'Guardar y entrar' }[mode]}
        </button>

        {mode === 'login' && (
          <button type="button" onClick={() => go('forgot')} className={linkClass}>
            ¿Olvidaste la contraseña o no tienes una?
          </button>
        )}
        {(mode === 'forgot' || mode === 'code') && (
          <button type="button" onClick={() => go('login')} className={linkClass}>
            Volver
          </button>
        )}
      </form>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
    </main>
  )
}
