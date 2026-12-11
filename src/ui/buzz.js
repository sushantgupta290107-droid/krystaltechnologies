/* A short tap of the phone's vibration motor, as feedback for a control that changed
   something you cannot see under your thumb. Only after the visitor has touched the page
   (browsers refuse it before then), and never with reduced motion. */
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function buzz(ms = 8) {
  if (still || typeof navigator.vibrate !== 'function') return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    navigator.vibrate(ms);
  } catch {
    /* no motor */
  }
}
