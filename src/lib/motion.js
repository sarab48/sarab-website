// Motion preference — the OS setting, or the accessibility widget's "stop motion" switch.
export function prefersReducedMotion() {
  if (typeof window === 'undefined') return false
  try {
    if (JSON.parse(localStorage.getItem('sarab-a11y') || '{}').motionOff) return true
  } catch { /* storage blocked — fall through */ }
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
