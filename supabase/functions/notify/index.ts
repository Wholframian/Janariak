// Janariak · Edge Function `notify`
// GET  → devuelve la clave pública VAPID (la app la necesita para suscribirse).
// POST → la llama la base de datos con un secreto compartido: cambios en listas
//        (aviso al resto del hogar) o avisos ya redactados (calendario, recordatorios).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'
import webpush from 'npm:web-push@3.6.7'

const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY') ?? ''
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY') ?? ''
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'https://wholframian.github.io/Janariak/'
const APP_URL = Deno.env.get('APP_URL') ?? 'https://wholframian.github.io/Janariak/'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

/** "Leche", "Leche y Huevos", "Leche, Huevos y 3 más" */
export function listNames(names: string[]): string {
  const clean = names.filter(Boolean)
  if (clean.length <= 2) return clean.join(' y ')
  if (clean.length === 3) return `${clean[0]}, ${clean[1]} y ${clean[2]}`
  return `${clean[0]}, ${clean[1]} y ${clean.length - 2} más`
}

interface ListPayload {
  kind?: 'list'
  list_id: string
  actor: string
  action: 'added' | 'checked'
  names: string[]
}

/** Aviso ya redactado por la base de datos (calendario, recordatorios…). */
interface GenericPayload {
  kind: 'generic'
  user_ids: string[]
  title: string
  body: string
  url: string
  tag: string
}

type Subscription = { id: string; endpoint: string; p256dh: string; auth: string }

async function sendAll(subs: Subscription[], message: string) {
  let sent = 0
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message, { TTL: 60 * 60 })
        sent++
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode
        // El dispositivo ya no acepta avisos: se borra la suscripción
        if (status === 404 || status === 410) await admin.from('push_subscriptions').delete().eq('id', s.id)
        else console.error('push', status, (e as Error).message)
      }
    }),
  )
  return sent
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method === 'GET') return json({ publicKey: VAPID_PUBLIC_KEY })
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405)

  const { data: secret, error: secretError } = await admin.rpc('push_secret')
  if (secretError || !secret || req.headers.get('x-janariak-secret') !== secret) return json({ error: 'No autorizado' }, 401)
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return json({ error: 'Faltan las claves VAPID' }, 500)
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)

  const payload = (await req.json()) as ListPayload | GenericPayload
  if (payload.kind === 'generic') {
    if (!payload.user_ids?.length) return json({ sent: 0 })
    const { data: subs } = await admin.from('push_subscriptions').select('id, endpoint, p256dh, auth').in('user_id', payload.user_ids)
    if (!subs?.length) return json({ sent: 0 })
    const url = /^https?:/.test(payload.url) ? payload.url : `${APP_URL}${payload.url.replace(/^\//, '')}`
    return json({ sent: await sendAll(subs, JSON.stringify({ title: payload.title, body: payload.body, tag: payload.tag, url })) })
  }
  const p = payload
  const { data: list } = await admin.from('lists').select('id, name, emoji, household_id').eq('id', p.list_id).single()
  if (!list) return json({ sent: 0 })

  const [{ data: actor }, { data: members }] = await Promise.all([
    admin.from('profiles').select('display_name').eq('id', p.actor).single(),
    admin.from('household_members').select('user_id').eq('household_id', list.household_id).neq('user_id', p.actor),
  ])
  const ids = (members ?? []).map((m) => m.user_id)
  if (ids.length === 0) return json({ sent: 0 })
  const { data: subs } = await admin.from('push_subscriptions').select('id, endpoint, p256dh, auth').in('user_id', ids)
  if (!subs?.length) return json({ sent: 0 })

  const who = actor?.display_name || 'Alguien'
  const what = listNames(p.names)
  const title = `${list.emoji ?? '🛒'} ${list.name}`
  const body = p.action === 'checked' ? `${who} ha comprado ${what}` : `${who} ha añadido ${what}`
  const message = JSON.stringify({ title, body, tag: `lista-${list.id}`, url: `${APP_URL}listas/${list.id}` })

  return json({ sent: await sendAll(subs, message) })
})
