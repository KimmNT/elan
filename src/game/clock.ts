import type { State } from './api.ts'

/** Clock minutes since midnight: the owner wakes at 07:00, élan opens 09:00–17:00 and the day ends at midnight. */
export const wake = 420, opens = 540, shiftEnd = 1020, warning = 1410, midnight = 1440
/** Game minutes per simulation second outside the shift (the morning and the evening). */
export const offRate = 3.5

type Clocked = Pick<State, 'phase' | 'morning' | 'elapsed' | 'duration' | 'stoppedAt' | 'afterHours'>

/** The time of day the save is at, in unfloored minutes. Every page and the salon read it from here. */
export function clockMinutes(s: Clocked): number {
  // Seconds stepped to a boundary can land a hair short of it in floating point: read those as the boundary.
  const upTo = (m: number, end: number) => m >= end - 1e-6 ? end : m
  if (s.phase === 'morning') return upTo(wake + s.morning * offRate, opens)
  if (s.phase === 'open') return opens + (shiftEnd - opens) * Math.min(1, s.elapsed / s.duration)
  return upTo(s.stoppedAt + s.afterHours * offRate, midnight)
}

/** Simulation seconds in the morning and in the evening from `stoppedAt` to midnight. */
export const morningSeconds = (opens - wake) / offRate
export const eveningSeconds = (stoppedAt: number) => Math.max(0, (midnight - stoppedAt) / offRate)

/**
 * The salon's lighting curve position (0 = full day, 1 = night) for a clock minute. The shift keeps its 09:00–17:00
 * curve (dusk from about 15:20); the evening is night, and the morning brightens from night at 07:00 to day at 09:00.
 */
export function shiftLight(minutes: number): number {
  if (minutes >= shiftEnd) return 1
  if (minutes >= opens) return (minutes - opens) / (shiftEnd - opens)
  return 1 - 0.47 * Math.max(0, minutes - wake) / (opens - wake)
}

/** "07:05" for 425.4 minutes. */
export function clockText(minutes: number): string {
  const m = Math.floor(minutes)
  const pad = (n: number) => String(n).padStart(2, '0')
  return pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60)
}

/** The evening has reached midnight and the owner has not gone to bed yet. */
export function atMidnight(s: Clocked): boolean {
  return s.phase !== 'morning' && s.phase !== 'open' && clockMinutes(s) >= midnight
}
