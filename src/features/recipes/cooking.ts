import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'

export interface CookingSession {
  id: string
  recipe_id: string
  servings: number
  current_step: number
}

/** Retoma la sesión abierta de esta receta o empieza una nueva. */
export async function openSession(recipeId: string, servings: number): Promise<CookingSession> {
  const existing = await supabase
    .from('cooking_sessions')
    .select('id, recipe_id, servings, current_step')
    .eq('recipe_id', recipeId)
    .is('finished_at', null)
    .maybeSingle()
  if (existing.error) throw existing.error
  if (existing.data) return existing.data as CookingSession
  const { data, error } = await supabase
    .from('cooking_sessions')
    .insert({ recipe_id: recipeId, servings, current_step: 0 })
    .select('id, recipe_id, servings, current_step')
    .single()
  if (error) throw error
  return data as CookingSession
}

export async function saveStep(sessionId: string, step: number, servings: number) {
  const { error } = await supabase.from('cooking_sessions').update({ current_step: step, servings }).eq('id', sessionId)
  if (error) throw error
}

export async function finishSession(sessionId: string) {
  const { error } = await supabase.from('cooking_sessions').update({ finished_at: new Date().toISOString() }).eq('id', sessionId)
  if (error) throw error
}

export interface Consumed {
  ingredient_id: string
  name: string
  remaining: number
  unit_code: string | null
}

export async function consumeFromPantry(recipeId: string, householdId: string, servings: number): Promise<Consumed[]> {
  const { data, error } = await supabase.rpc('consume_recipe_from_pantry', {
    p_recipe_id: recipeId,
    p_household_id: householdId,
    p_servings: servings,
  })
  if (error) throw error
  return data as Consumed[]
}

/** Mantiene la pantalla encendida mientras se cocina (si el navegador lo permite). */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    const request = async () => {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen')
      } catch {
        /* sin permiso o sin soporte: seguimos sin él */
      }
    }
    request()
    const onVisible = () => document.visibilityState === 'visible' && request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release().catch(() => {})
    }
  }, [])
}

export interface Timer {
  key: string
  label: string
  totalMs: number
  /** Momento en que acaba si está en marcha; null si está en pausa */
  endsAt: number | null
  /** Lo que queda cuando está en pausa */
  leftMs: number
  done: boolean
}

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    ;[0, 0.35, 0.7].forEach((t) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + t)
      gain.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.3)
      osc.connect(gain).connect(ctx.destination)
      osc.start(ctx.currentTime + t)
      osc.stop(ctx.currentTime + t + 0.32)
    })
    window.setTimeout(() => ctx.close(), 1500)
  } catch {
    /* sin audio */
  }
  navigator.vibrate?.([300, 150, 300, 150, 300])
}

/** Varios temporizadores a la vez; siguen corriendo aunque cambies de paso. */
export function useTimers() {
  const [timers, setTimers] = useState<Timer[]>([])
  const [now, setNow] = useState(() => Date.now())
  const fired = useRef(new Set<string>())

  const running = timers.some((t) => t.endsAt != null && !t.done)
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [running])

  useEffect(() => {
    const finished = timers.filter((t) => t.endsAt != null && !t.done && t.endsAt <= now)
    if (finished.length === 0) return
    finished.forEach((t) => {
      if (!fired.current.has(t.key)) {
        fired.current.add(t.key)
        beep()
      }
    })
    setTimers((ts) => ts.map((t) => (finished.some((f) => f.key === t.key) ? { ...t, done: true, endsAt: null, leftMs: 0 } : t)))
  }, [now, timers])

  const left = useCallback((t: Timer) => (t.done ? 0 : t.endsAt != null ? Math.max(0, t.endsAt - now) : t.leftMs), [now])

  const start = (key: string, label: string, ms: number) =>
    setTimers((ts) => {
      fired.current.delete(key)
      const others = ts.filter((t) => t.key !== key)
      return [...others, { key, label, totalMs: ms, endsAt: Date.now() + ms, leftMs: ms, done: false }]
    })
  const toggle = (key: string) =>
    setTimers((ts) =>
      ts.map((t) =>
        t.key !== key || t.done
          ? t
          : t.endsAt != null
            ? { ...t, endsAt: null, leftMs: Math.max(0, t.endsAt - Date.now()) }
            : { ...t, endsAt: Date.now() + t.leftMs },
      ),
    )
  const remove = (key: string) => setTimers((ts) => ts.filter((t) => t.key !== key))

  return { timers, left, start, toggle, remove }
}

export const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
}
