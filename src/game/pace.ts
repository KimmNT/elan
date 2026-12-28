import type { State } from './api.ts'
import type { ShiftLength } from './shift-preference.ts'
import { morningSeconds, offRate, opens, shiftEnd } from './clock.ts'

const shiftMinutes = shiftEnd - opens
// Repeated fractional frames can leave the last frame just shy of a phase change.
const tolerance = 1e-7 // game minutes

/** Convert one real frame to the existing tick units, splitting it wherever the clock rate changes. */
export function simulationSeconds(s: Pick<State, 'phase' | 'morning' | 'elapsed' | 'duration'>,
  realSeconds: number, minutes: ShiftLength): number {
  if (!Number.isFinite(realSeconds) || realSeconds <= 0) return 0
  let remaining = realSeconds * (shiftMinutes / (minutes * 60))
  // Closing uses the evening rate immediately, even if the owner closed early.
  if (s.phase === 'closing' || s.phase === 'closed') return remaining / offRate

  let morning = 0
  if (s.phase === 'morning') {
    morning = Math.max(0, morningSeconds - s.morning)
    if (remaining < morning * offRate - tolerance) return remaining / offRate
    remaining -= morning * offRate
    if (remaining <= tolerance) return morning
  }

  const shiftLeft = s.duration - s.elapsed
  const evening = remaining - shiftLeft * shiftMinutes / s.duration
  if (evening < -tolerance) return morning + remaining * s.duration / shiftMinutes
  // Salon subtracts each guest and staff deadline separately. Leave room for that
  // rounding at exactly 17:00 so the last subtraction still closes the shift.
  return morning + shiftLeft + (evening > tolerance ? evening / offRate : 1e-10)
}

/** Real seconds until a guest or staff deadline. Work can continue past closing. */
export function countdown(s: Pick<State, 'phase' | 'elapsed' | 'duration'>, seconds: number, minutes: ShiftLength) {
  const open = s.phase === 'open' ? Math.min(seconds, s.duration - s.elapsed) : 0
  const clockMinutes = open * shiftMinutes / s.duration + (seconds - open) * offRate
  return Math.max(0, Math.ceil(clockMinutes * minutes * 60 / shiftMinutes - tolerance))
}
