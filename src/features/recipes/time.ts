/** "1:30" → 90 s · "20" → 20 min · "5 s" / "5 seg" → 5 s · "1,5" → 90 s */
export function parseTime(v: string): number | null {
  const t = v.trim().toLowerCase().replace(',', '.')
  if (!t) return null
  const mmss = t.match(/^(\d+):(\d{1,2})$/)
  if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2])
  const sec = t.match(/^(\d+(?:\.\d+)?)\s*s(?:eg)?\.?$/)
  if (sec) return Math.round(Number(sec[1]))
  const min = t.match(/^(\d+(?:\.\d+)?)\s*(?:m|min)?\.?$/)
  if (min) return Math.round(Number(min[1]) * 60)
  return null
}

export const formatMinutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`)

/** 5 → "5 seg", 90 → "1 min 30 seg", 1200 → "20 min", 5400 → "1 h 30 min" */
export function formatDuration(sec: number) {
  if (sec < 60) return `${sec} seg`
  const m = Math.floor(sec / 60)
  const s = sec % 60
  if (m < 10 && s) return `${m} min ${s} seg`
  return formatMinutes(Math.round(sec / 60))
}
