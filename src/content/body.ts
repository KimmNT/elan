/**
 * The owner's body: Stamina (today's energy) and Strength (fitness over time). They change how the owner feels and
 * moves, never the business. Walking, gym games and Library lessons drain Stamina. Sleep refills it, and an energy drink restores
 * 40 points. Strength sets the size of the tank, so the same walk leaves a stronger owner further from tired.
 */
export type Body = { stamina: number; strength: number; strengthProgress: number }

/** Stamina lost per metre the owner walks: full to tired in about 940 m (about 4.3 minutes at street pace). */
export const staminaPerMetre = 0.08
/** Below this the owner is tired: the same line for every tank, as with hunger and thirst. */
export const tiredLine = 25

/** The highest Strength level the gym can reach (a 280 tank). */
export const topStrength = 10
/** The tank: 100 at Strength 1, plus 20 for each level above it, up to level 10. */
export const staminaMax = (strength: number) => 100 + 20 * (Math.min(topStrength, Math.max(1, Math.floor(strength))) - 1)
export const isTired = (stamina: number | undefined) => typeof stamina === 'number' && stamina < tiredLine

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/**
 * Make a loaded save's body usable: saves from before version 14 start rested at Strength 1, and damaged values are
 * clamped (a whole Strength level from 1 to 10, stamina within its tank, progress between 0 and 1, and none at the top
 * level, where the ring shows full).
 */
export function withBody<T extends object>(s: T): T {
  if (!s || typeof s !== 'object') return s
  const state = s as T & Partial<Body>
  state.strength = finite(state.strength) ? Math.min(topStrength, Math.max(1, Math.floor(state.strength))) : 1
  const max = staminaMax(state.strength)
  state.stamina = finite(state.stamina) ? Math.min(max, Math.max(0, state.stamina)) : max
  state.strengthProgress = finite(state.strengthProgress) && state.strength < topStrength ? Math.min(1, Math.max(0, state.strengthProgress)) : 0
  return s
}
