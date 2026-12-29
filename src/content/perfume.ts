export const perfumeLessons = ['notes', 'drops', 'packaging'] as const
export type PerfumeLesson = typeof perfumeLessons[number]

export const tops = ['bergamot', 'pear'] as const
export const hearts = ['rose', 'jasmine'] as const
export const bases = ['cedar', 'vanilla'] as const
export const bottles = ['round', 'square'] as const
export const ribbons = ['gold', 'sage'] as const

export type Blend = {
  top: typeof tops[number]
  heart: typeof hearts[number]
  base: typeof bases[number]
  drops: [number, number, number]
  bottle: typeof bottles[number]
  ribbon: typeof ribbons[number]
}

/** A fresh copy per appointment so trying a blend never changes the request. */
export function requestFor(guestId: number): Blend {
  const n = guestId - 1
  return {
    top: tops[n % 2],
    heart: hearts[Math.floor(n / 2) % 2],
    base: bases[Math.floor(n / 4) % 2],
    drops: [1 + (n + 2) % 4, 1 + (3 * n + 1) % 4, 1 + Math.floor(n / 3) % 4],
    bottle: bottles[Math.floor((n + 1) / 3) % 2],
    ribbon: ribbons[Math.floor((n + 1) / 2) % 2],
  }
}

export type Formula = Omit<Blend, 'bottle' | 'ribbon'>

export function validFormula(value: unknown): value is Formula {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const { top, heart, base, drops } = value as Formula
  return tops.includes(top) && hearts.includes(heart) && bases.includes(base) &&
    Array.isArray(drops) && drops.length === 3 &&
    [drops[0], drops[1], drops[2]].every(n => Number.isInteger(n) && n >= 1 && n <= 4)
}

export function validBlend(value: unknown): value is Blend {
  return validFormula(value) && bottles.includes((value as Blend).bottle) && ribbons.includes((value as Blend).ribbon)
}

/** Each note earns 18 points, each exact measure 10, and each packaging choice 8. */
export function scoreBlend(guestId: number, blend: Blend) {
  const target = requestFor(guestId)
  const notes = (['top', 'heart', 'base'] as const).filter(key => target[key] === blend[key])
  const measures = target.drops.filter((count, i) => count === blend.drops[i])
  return 18 * notes.length + 10 * measures.length +
    (target.bottle === blend.bottle ? 8 : 0) + (target.ribbon === blend.ribbon ? 8 : 0)
}
