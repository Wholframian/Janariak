import { supabase } from '@/lib/supabase'

export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on'

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export async function getPushState(): Promise<PushState> {
  if (!('serviceWorker' in navigator)) return 'unsupported'
  // En iPhone/iPad los avisos solo funcionan con la app añadida a la pantalla de inicio
  if (!('PushManager' in window) || !('Notification' in window)) return isIos() && !isStandalone() ? 'needs-install' : 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  return sub ? 'on' : 'off'
}

function base64UrlToUint8Array(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function vapidPublicKey(): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ publicKey: string }>('notify', { method: 'GET' })
  if (error) throw new Error('El servidor de avisos no responde. Inténtalo más tarde.')
  if (!data?.publicKey) throw new Error('El servidor de avisos aún no está configurado.')
  return data.publicKey
}

/** Quién activó los avisos en este dispositivo: así se distingue «los apagué yo» de «se han perdido». */
const OWNER_KEY = 'avisos-activados-por'

const subscribe = (reg: ServiceWorkerRegistration, key: string) =>
  reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToUint8Array(key) })

async function saveSubscription(sub: PushSubscription, userId: string) {
  const json = sub.toJSON()
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: sub.endpoint,
    p_p256dh: json.keys?.p256dh ?? '',
    p_auth: json.keys?.auth ?? '',
    p_user_agent: navigator.userAgent.slice(0, 200),
  })
  if (error) throw error
  localStorage.setItem(OWNER_KEY, userId)
}

export async function enablePush(userId: string): Promise<void> {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Has bloqueado los avisos. Actívalos en los ajustes del navegador.')
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ?? (await subscribe(reg, await vapidPublicKey()))
  await saveSubscription(sub, userId)
}

export async function disablePush(): Promise<void> {
  localStorage.removeItem(OWNER_KEY)
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  if (!sub) return
  await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
}

/**
 * 'lost': estaban activados, se han perdido y hace falta que la persona pulse para recuperarlos.
 * 'blocked': estaban activados y el permiso está ahora bloqueado; solo se arregla en los ajustes del móvil.
 */
export type PushHealth = 'ok' | 'lost' | 'blocked'

/**
 * Al abrir la app: el móvil puede anular la suscripción por su cuenta, sin avisar.
 * Si la persona tenía los avisos activados, se renueva sola; si el navegador exige un toque, devuelve 'lost'.
 * Un fallo de red lanza un error: no significa que los avisos se hayan perdido.
 */
export async function restorePush(userId: string): Promise<PushHealth> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'ok'
  const owner = localStorage.getItem(OWNER_KEY)
  if (Notification.permission === 'denied') return owner === userId ? 'blocked' : 'ok'
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  // Sin marca pero con suscripción: los activó antes de que existiera la marca
  if (owner ? owner !== userId : !sub) return 'ok'

  if (sub) {
    const { data, error } = await supabase.from('push_subscriptions').select('id').eq('endpoint', sub.endpoint).maybeSingle()
    if (error) throw error
    if (data) {
      localStorage.setItem(OWNER_KEY, userId)
      return 'ok'
    }
    // El servidor la borró porque el móvil ya no la aceptaba: hay que crear otra
  }
  localStorage.setItem(OWNER_KEY, userId)
  if (Notification.permission !== 'granted') return 'lost'
  // Primero la clave: si no hay conexión, no se toca nada
  const key = await vapidPublicKey()
  let fresh: PushSubscription
  try {
    await sub?.unsubscribe()
    fresh = await subscribe(reg, key)
  } catch {
    return 'lost'
  }
  await saveSubscription(fresh, userId)
  return 'ok'
}
