/**
 * Código del widget de iPhone para la app gratuita Scriptable.
 * Lleva dentro el token de este iPhone (solo sirve para los widgets y se puede revocar desde Mi hogar).
 */
/** Cómo se abre Familia al tocar el widget. */
export type WidgetOpen = 'app' | 'scriptable' | 'safari'

export function iphoneWidgetScript(token: string, apiUrl: string, apiKey: string, appUrl: string, open: WidgetOpen = 'app') {
  return `// Familia · widget para iPhone (Scriptable)
// En el widget, pulsa «Parameter» y escribe: agenda, calendario o compra.
const TOKEN = ${JSON.stringify(token)}
const API = ${JSON.stringify(apiUrl)}
const KEY = ${JSON.stringify(apiKey)}
const APP = ${JSON.stringify(appUrl)}
// Qué abre el widget al tocarlo (puedes cambiarlo aquí o volver a copiar el código desde Mi hogar):
//   'app'        → la app Familia instalada en la pantalla de inicio (enlace webapp://).
//                  Apple no lo garantiza: si al tocar sale «dirección no válida» o no pasa nada, usa 'scriptable'.
//   'scriptable' → Familia a pantalla completa dentro de Scriptable. Funciona siempre;
//                  la primera vez hay que iniciar sesión ahí dentro.
//   'safari'     → la web en Safari
const ABRIR = ${JSON.stringify(open)}
const openUrl = (path) =>
  ABRIR === 'app' ? APP.replace('https://', 'webapp://') + path
  : ABRIR === 'scriptable' ? 'scriptable:///run/' + encodeURIComponent(Script.name()) + '?abrir=' + encodeURIComponent(path)
  : APP + path

// Al tocar el widget en modo 'scriptable' se abre Familia aquí mismo, a pantalla completa
const OPENING = !config.runsInWidget && args.queryParameters && args.queryParameters.abrir !== undefined

const kind = String(args.widgetParameter || 'agenda').toLowerCase().trim()
const family = config.widgetFamily || 'large'
const BG = Color.dynamic(new Color('#ffffff'), new Color('#1c1917'))
const INK = Color.dynamic(new Color('#1c1917'), new Color('#f5f5f4'))
const MUTED = Color.dynamic(new Color('#78716c'), new Color('#a8a29e'))
const BRAND = new Color('#c2412a')
const DAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

async function rpc(fn, body = {}) {
  const r = new Request(API + '/rest/v1/rpc/' + fn)
  r.method = 'POST'
  r.headers = { apikey: KEY, 'Content-Type': 'application/json' }
  r.body = JSON.stringify(Object.assign({ p_token: TOKEN }, body))
  r.timeoutInterval = 15
  const data = await r.loadJSON()
  if (r.response.statusCode >= 300) throw new Error(data.message || 'Error ' + r.response.statusCode)
  return data
}

const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const isoWeek = (d) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7))
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7)
}
function dayLabel(day, today) {
  if (day === iso(today)) return 'Hoy'
  if (day === iso(addDays(today, 1))) return 'Mañana'
  const d = new Date(day + 'T12:00')
  return ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][d.getDay()] + ' ' + d.getDate()
}
function header(w, text, sub) {
  const s = w.addStack()
  s.centerAlignContent()
  const t = s.addText(text)
  t.font = Font.boldSystemFont(14)
  t.textColor = BRAND
  s.addSpacer()
  if (sub) {
    const x = s.addText(sub)
    x.font = Font.mediumSystemFont(11)
    x.textColor = MUTED
  }
  w.addSpacer(6)
}
function bar(stack, hex) {
  const b = stack.addStack()
  b.size = new Size(4, 16)
  b.cornerRadius = 2
  b.backgroundColor = new Color(hex || '#c2412a')
}

async function agenda(w) {
  const data = await rpc('widget_data')
  const today = new Date()
  const max = family === 'small' ? 4 : family === 'medium' ? 5 : 12
  header(w, '📅 Agenda', family === 'small' ? '' : data.household || '')
  const events = data.events || []
  if (!events.length) {
    const t = w.addText('Nada a la vista 🎉')
    t.font = Font.systemFont(13)
    t.textColor = MUTED
  }
  let last = ''
  for (const e of events.slice(0, max)) {
    if (e.day !== last && family !== 'small') {
      const d = w.addText(dayLabel(e.day, today).toUpperCase())
      d.font = Font.semiboldSystemFont(10)
      d.textColor = MUTED
      w.addSpacer(2)
      last = e.day
    }
    const row = w.addStack()
    row.centerAlignContent()
    row.spacing = 6
    bar(row, e.color)
    const time = row.addText(family === 'small' && e.day !== iso(today) ? dayLabel(e.day, today) : e.time || 'Todo el día')
    time.font = Font.mediumMonospacedSystemFont(11)
    time.textColor = MUTED
    const t = row.addText(((e.emoji ? e.emoji + ' ' : '') + e.title).trim())
    t.font = Font.semiboldSystemFont(13)
    t.textColor = INK
    t.lineLimit = 1
    w.addSpacer(4)
  }
  w.url = openUrl('calendario')
}

async function compra(w) {
  const data = await rpc('widget_data')
  const list = data.list || {}
  const items = list.items || []
  header(w, '🛒 ' + (list.name || 'Compra'), items.length ? items.length + ' pendientes' : '')
  if (!items.length) {
    const t = w.addText('No falta nada 👌')
    t.font = Font.systemFont(13)
    t.textColor = MUTED
  }
  const max = family === 'small' ? 5 : family === 'medium' ? 5 : 14
  const cols = family === 'medium' || family === 'large' ? 2 : 1
  const shown = items.slice(0, max * cols)
  const grid = w.addStack()
  grid.spacing = 10
  for (let c = 0; c < cols; c++) {
    const col = grid.addStack()
    col.layoutVertically()
    col.spacing = 4
    for (const it of shown.slice(c * max, (c + 1) * max)) {
      const t = col.addText((it.icon || '•') + ' ' + it.name + (it.qty ? '  ' + it.qty : ''))
      t.font = Font.systemFont(13)
      t.textColor = INK
      t.lineLimit = 1
    }
    if (c < cols - 1) grid.addSpacer()
  }
  if (items.length > shown.length) {
    w.addSpacer(4)
    const more = w.addText('y ' + (items.length - shown.length) + ' más…')
    more.font = Font.systemFont(11)
    more.textColor = MUTED
  }
  w.url = openUrl((list.id ? 'listas/' + list.id : 'listas'))
}

async function calendario(w) {
  const today = new Date()
  const first = new Date(today.getFullYear(), today.getMonth(), 1)
  const start = addDays(first, -((first.getDay() + 6) % 7))
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const data = await rpc('widget_calendar', { p_from: iso(days[0]), p_to: iso(days[41]) })
  const byDay = {}
  for (const e of data.events || []) (byDay[e.day] = byDay[e.day] || []).push(e)
  const weeks = family === 'large' ? 6 : 2
  const cellW = Math.floor((Math.min(Device.screenSize().width - 40, 364) - 24) / 7)
  const from = family === 'large' ? 0 : Math.floor(days.findIndex((d) => iso(d) === iso(today)) / 7) * 7
  header(w, MONTHS[today.getMonth()].replace(/^./, (c) => c.toUpperCase()) + ' ' + today.getFullYear(), 'semana ' + isoWeek(today))
  const head = w.addStack()
  for (const d of DAYS) {
    const c = head.addStack()
    c.size = new Size(cellW, 14)
    c.addSpacer()
    const t = c.addText(d)
    t.font = Font.semiboldSystemFont(10)
    t.textColor = MUTED
    c.addSpacer()
  }
  for (let wk = 0; wk < weeks; wk++) {
    const row = w.addStack()
    for (const d of days.slice(from + wk * 7, from + wk * 7 + 7)) {
      const cell = row.addStack()
      cell.layoutVertically()
      cell.size = new Size(cellW, family === 'large' ? 44 : 50)
      const num = cell.addStack()
      num.addSpacer()
      const n = num.addText(String(d.getDate()))
      n.font = iso(d) === iso(today) ? Font.heavySystemFont(12) : Font.mediumSystemFont(12)
      n.textColor = iso(d) === iso(today) ? BRAND : d.getMonth() === today.getMonth() ? INK : MUTED
      num.addSpacer()
      const list = byDay[iso(d)] || []
      for (const e of list.slice(0, family === 'large' ? 2 : 3)) {
        const chip = cell.addStack()
        chip.backgroundColor = new Color(e.color || '#c2412a')
        chip.cornerRadius = 3
        chip.setPadding(0, 2, 0, 2)
        const t = chip.addText(e.title)
        t.font = Font.semiboldSystemFont(8)
        t.textColor = Color.white()
        t.lineLimit = 1
        cell.addSpacer(1)
      }
      if (list.length > (family === 'large' ? 2 : 3)) {
        const more = cell.addText('+' + (list.length - (family === 'large' ? 2 : 3)))
        more.font = Font.boldSystemFont(8)
        more.textColor = MUTED
      }
      cell.addSpacer()
    }
  }
  w.url = openUrl('calendario')
}

async function lockScreen(w) {
  const data = await rpc('widget_data')
  const e = (data.events || [])[0]
  const t = w.addText(e ? (e.time ? e.time + ' ' : '') + e.title : 'Sin planes')
  t.font = Font.semiboldSystemFont(13)
  if (e && family === 'accessoryRectangular') {
    const d = w.addText(dayLabel(e.day, new Date()))
    d.font = Font.systemFont(11)
  }
  w.url = openUrl('calendario')
}

if (OPENING) {
  const web = new WebView()
  await web.loadURL(APP + args.queryParameters.abrir)
  await web.present(true)
} else {
  const w = new ListWidget()
  w.backgroundColor = BG
  w.setPadding(12, 12, 12, 12)
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000)
  try {
    if (family.startsWith('accessory')) await lockScreen(w)
    else if (kind.startsWith('cal')) await calendario(w)
    else if (kind.startsWith('comp')) await compra(w)
    else await agenda(w)
  } catch (err) {
    const t = w.addText('Familia: ' + err.message)
    t.font = Font.systemFont(12)
    t.textColor = MUTED
  }
  if (family !== 'small') w.addSpacer()

  if (config.runsInWidget) Script.setWidget(w)
  else await w.presentLarge()
}
Script.complete()
`
}
