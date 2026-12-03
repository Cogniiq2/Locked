/** Vibration is available on Android browsers; iOS Safari offers none, so this is silent there. */
export const hapticsSupported = typeof navigator !== 'undefined' && 'vibrate' in navigator
let enabled = true
export const setHaptics = (on: boolean) => { enabled = on }
const fire = (p: number | number[]) => { if (enabled && hapticsSupported) { try { navigator.vibrate(p) } catch { /* ignored */ } } }
export const haptic = {
  tick: () => fire(8),
  lock: () => fire([14, 40, 28]),
  warn: () => fire([30, 60, 30]),
}
