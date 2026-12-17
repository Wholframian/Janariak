export const pad = (n: number) => String(n).padStart(2, '0')

/** Suma minutos a «HH:MM» (dando la vuelta a medianoche). */
export function addMinutes(t: string, n: number) {
  const [h, m] = t.split(':').map(Number)
  const total = (((h * 60 + m + n) % 1440) + 1440) % 1440
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`
}
export const minutesBetween = (a: string, b: string) => {
  const [ah, am] = a.split(':').map(Number)
  const [bh, bm] = b.split(':').map(Number)
  return (((bh * 60 + bm - (ah * 60 + am)) % 1440) + 1440) % 1440
}
