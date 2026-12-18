/**
 * Pequeña vibración de confirmación (Android). En iPhone el navegador no deja vibrar
 * y simplemente no pasa nada.
 */
export function tick(ms = 8) {
  try {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(ms)
  } catch {
    // sin vibración
  }
}
