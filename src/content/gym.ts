/**
 * The gym (Stamina and Strength, step 3): three stations, each a short game played with one key or one tap. A game
 * ends OK, Good or Great; the result fills a share of the Strength ring, smaller at higher levels, and costs Stamina.
 * At 100% Strength goes up a level, the rest carries over, and current Stamina rises with the bigger tank.
 * Pure rules only: the panel (src/ui/workout.ts) records the input times and the salon (`train`) saves the result.
 */
import { staminaMax, tiredLine, topStrength, type Body } from './body.ts'

export { topStrength }
export type Station = 'bench' | 'rope' | 'bag'
export type Result = 'ok' | 'good' | 'great'
export const stations: Station[] = ['bench', 'rope', 'bag']

/** Coach Marcus at the front desk: he greets the owner and explains training. He sells nothing. */
export const coach = {
  name: 'Coach Marcus',
  greeting: 'Welcome in! The bench, the rope and the bag are all yours. Every game makes you a little stronger.',
  tips: 'Each game costs 15 Stamina, so come rested. A better result fills your Strength ring faster, and every level gives you more Stamina.',
}

/** Stamina a finished game costs. A game left early costs nothing. */
export const gymCost = 15
const baseGain: Record<Result, number> = { ok: 0.05, good: 0.1, great: 0.15 }
/** A level's share of the ring per result: the level-1 share, halved by level 5 (÷ 1 + 0.25 per level above 1). */
export const gymGain = (result: Result, strength: number) => baseGain[result] / (1 + 0.25 * (Math.max(1, Math.floor(strength)) - 1))
/** The gain as the result line shows it: a percentage with one decimal when it is not whole ("15", "7.5"). */
export const gainText = (result: Result, strength: number) => String(Math.round(gymGain(result, strength) * 1000) / 10)
/** Each level-up adds the tank's growth to current Stamina too, so the ring does not look emptier at the reward. */
const levelStamina = staminaMax(2) - staminaMax(1)
// Ten 10% gains add up to 0.9999999999999999: anything this close to a full ring counts as full.
const tolerance = 1e-9

export function canTrain(body: Body): 'ok' | 'tired' | 'top' {
  if (body.strength >= topStrength) return 'top'
  return body.stamina < tiredLine ? 'tired' : 'ok'
}

/** The body after a finished game: pay the Stamina, add the result's share, level up with carry-over (top 10). */
export function trained(body: Body, result: Result): Body {
  let { strength, strengthProgress: progress } = body
  let stamina = Math.max(0, body.stamina - gymCost)
  progress += gymGain(result, strength)
  while (progress >= 1 - tolerance && strength < topStrength) {
    progress -= 1
    strength++
    stamina += levelStamina
  }
  if (strength >= topStrength || progress < tolerance) progress = 0
  return { strength, strengthProgress: Math.min(1, progress), stamina: Math.min(staminaMax(strength), stamina) }
}

// The bench: hold to lift, let go while the sweeping marker is in the green band. Five lifts per set.
export const lifts = 5
/** One sweep up and back takes 1.6 s. */
export const sweep = 1600
export const band = { from: 0.38, to: 0.62 }
/** A lift held this long without letting go ends as a miss. */
export const longestLift = 3000
/** Where the marker is (0 to 1) this many milliseconds into a lift. */
export function markerAt(ms: number) {
  const phase = (((ms % sweep) + sweep) % sweep) / sweep
  return phase < 0.5 ? phase * 2 : 2 - phase * 2
}
/** One lift held this long: the marker's position at the release, or -1 (a miss) when it was held too long. */
export const benchLift = (held: number) => (held > longestLift ? -1 : markerAt(held))
/** Each release is the marker's position when the player let go, or -1 for a lift held too long. */
export function benchResult(releases: number[]): Result | null {
  if (!releases.some(r => r >= 0)) return null
  const hits = releases.filter(r => r >= band.from && r <= band.to).length
  return hits >= lifts ? 'great' : hits >= 3 ? 'good' : 'ok'
}

// The jump rope: tap as the rope comes round. Three count-in beats, then 16 beats 0.6 s apart (about 10 s).
export const beats = 16
export const beatGap = 600
export const countIn = 3
/** How far a tap may be from its beat and still count. */
export const beatWindow = 150
/** When beat `i` (0 to 15) comes round, in ms from the game's start (after the count-in). */
export const beatAt = (i: number) => (countIn + i) * beatGap
/** Taps are ms from the start. Each beat takes one tap; every stray tap cancels one hit, so mashing cannot win. */
export function ropeResult(taps: number[]): Result | null {
  const used = new Set<number>()
  let hits = 0
  let strays = 0
  const end = beatAt(beats - 1) + beatWindow
  for (const tap of taps) {
    if (tap < beatAt(0) - beatWindow || tap > end) continue // count-in taps and taps after the last beat are ignored
    const i = Math.round(tap / beatGap) - countIn
    if (i >= 0 && i < beats && !used.has(i) && Math.abs(tap - beatAt(i)) <= beatWindow) {
      used.add(i)
      hits++
    } else strays++
  }
  if (!hits && !strays) return null
  const score = hits - strays
  return score >= 14 ? 'great' : score >= 9 ? 'good' : 'ok'
}

// The punching bag: as many taps as possible in 10 seconds.
export const bagTime = 10000
/** Taps closer than this are one tap counted twice (a doubled click), not two punches. */
const fastestTap = 50
/** The punches that count: taps inside the 10 seconds, a doubled tap counted once. The live counter shows this too. */
export function bagTaps(taps: number[]) {
  let count = 0
  let last = -Infinity
  for (const tap of [...taps].sort((a, b) => a - b)) {
    if (tap < 0 || tap >= bagTime || tap - last < fastestTap) continue
    count++
    last = tap
  }
  return count
}
export function bagResult(taps: number[]): Result | null {
  const count = bagTaps(taps)
  if (!count) return null
  return count >= 60 ? 'great' : count >= 40 ? 'good' : 'ok'
}
