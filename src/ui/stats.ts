import { isLow } from '../content/food.ts'
import { isTired, staminaMax, topStrength } from '../content/body.ts'

/**
 * What each ring on the stats bar shows. Every stat is a ring: hunger and thirst out of 100, Stamina against the
 * tank its Strength gives, and Strength with its level as a corner badge, filling toward the next level. Labels are
 * English keys with their values; the bar translates them.
 */
export type Stat = 'hunger' | 'thirst' | 'stamina' | 'strength'
export type Ring = {
  stat: Stat
  fill: number // 0–100, how much of the ring is drawn
  now: number // aria-valuenow, rounded up so a sliver above 0 still reads as 1
  max: number
  low: boolean
  label: string
  values: Record<string, string>
  centre: string | null // a badge in the ring's corner beside the icon (Strength's level)
}
type Stats = { hunger: number; thirst: number; stamina: number; strength: number; strengthProgress: number }

const need = (stat: 'hunger' | 'thirst', value: number, label: string): Ring => {
  const now = Math.ceil(value)
  return { stat, fill: now, now, max: 100, low: isLow(value), label, values: { n: String(now) }, centre: null }
}

export function statRings(s: Stats): Ring[] {
  // At the top level there is no next level to fill toward: the ring shows full.
  const top = s.strength >= topStrength
  const tank = staminaMax(s.strength), stamina = Math.ceil(s.stamina), progress = top ? 100 : Math.min(99, Math.round(s.strengthProgress * 100)) // full only at the level-up itself
  return [
    need('hunger', s.hunger, 'Hunger {n} of 100'),
    need('thirst', s.thirst, 'Thirst {n} of 100'),
    {
      stat: 'stamina', fill: Math.ceil((s.stamina / tank) * 100), now: stamina, max: tank, low: isTired(s.stamina),
      label: 'Stamina {n} of {max}', values: { n: String(stamina), max: String(tank) }, centre: null,
    },
    {
      stat: 'strength', fill: progress, now: progress, max: 100, low: false,
      label: top ? 'Strength level {n} (max)' : 'Strength level {n}', values: { n: String(s.strength) }, centre: String(s.strength),
    },
  ]
}
