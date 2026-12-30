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

/** Ordered mixing uses the same six ingredients as the Library, independent of note layers. */
export const ingredients = [...tops, ...hearts, ...bases] as const
export type Ingredient = typeof ingredients[number]
export type Pour = { ingredient: Ingredient; drops: number }
export type MixFormula = { recipe: Pour[]; pours: Pour[] }
export type MixBlend = MixFormula & Pick<Blend, 'bottle' | 'ribbon'>
export const maxMixDrops = 50

/** A fixed request for an appointment. Persist the returned recipe when service begins. */
export function recipeFor(guestId: number, level: number): Pour[] {
  const n = Math.max(0, Math.floor(guestId || 1) - 1)
  const rank = Math.max(1, Math.floor(level || 1))
  const size = rank >= 7 ? 6 : rank >= 5 ? 5 : rank >= 3 ? 4 : rank === 2 ? 3 : 2 + (n + 1) % 2
  const initial: Ingredient[] = ['rose', 'jasmine', 'vanilla', 'bergamot', 'pear', 'cedar']
  return Array.from({ length: size }, (_, i) => ({
    ingredient: initial[(i + n) % initial.length],
    drops: 1 + ([0, 1, 4, 2, 3, 1][i] + n) % 5,
  }))
}

function validPour(value: unknown): value is Pour {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const pour = value as Pour
  return ingredients.includes(pour.ingredient) && Number.isInteger(pour.drops) && pour.drops >= 1 && pour.drops <= maxMixDrops
}

export function validMixFormula(value: unknown): value is MixFormula {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const formula = value as MixFormula
  return Array.isArray(formula.recipe) && formula.recipe.length >= 2 && formula.recipe.length <= 6 &&
    formula.recipe.every(validPour) && new Set(formula.recipe.map(pour => pour.ingredient)).size === formula.recipe.length &&
    Array.isArray(formula.pours) && formula.pours.length <= maxMixDrops && formula.pours.every(validPour) &&
    formula.pours.reduce((sum, pour) => sum + pour.drops, 0) <= maxMixDrops
}

export function validMixBlend(value: unknown): value is MixBlend {
  return validMixFormula(value) && value.pours.length > 0 &&
    bottles.includes((value as MixBlend).bottle) && ribbons.includes((value as MixBlend).ribbon)
}

/** Consecutive pours of the same ingredient form one step in the recipe. */
export function combineAdjacentPours(pours: readonly Pour[]): Pour[] {
  const result: Pour[] = []
  for (const pour of pours) {
    const previous = result.at(-1)
    if (previous?.ingredient === pour.ingredient) previous.drops += pour.drops
    else result.push({ ...pour })
  }
  return result
}

/** Ingredient identity is weighted above order; extra and missing pours reduce the score. */
export function scoreMix(recipe: readonly Pour[], pours: readonly Pour[]): number {
  recipe = combineAdjacentPours(recipe)
  pours = combineAdjacentPours(pours)
  if (!recipe.length || !pours.length) return 0
  const remaining = new Set(recipe.map((_, index) => index))
  let matches = 0, amount = 0, order = 0
  pours.forEach((pour, position) => {
    const index = [...remaining].find(i => recipe[i].ingredient === pour.ingredient)
    if (index === undefined) return
    remaining.delete(index)
    matches++
    amount += Math.min(recipe[index].drops, pour.drops) / Math.max(recipe[index].drops, pour.drops)
    if (index === position) order++
  })
  const total = Math.max(recipe.length, pours.length)
  const score = Math.round((60 * matches + 30 * amount + 10 * order) / total)
  const exact = recipe.length === pours.length && recipe.every((expected, index) =>
    expected.ingredient === pours[index].ingredient && expected.drops === pours[index].drops)
  return exact ? 100 : Math.min(99, score)
}

export type MixFeedback = 'perfect' | 'ingredient' | 'measure' | 'order' | 'packaging'

/** The guest mentions the most significant mismatch. */
export function mixFeedback(recipe: readonly Pour[], pours: readonly Pour[]): MixFeedback {
  recipe = combineAdjacentPours(recipe)
  pours = combineAdjacentPours(pours)
  if (recipe.length !== pours.length || recipe.some(expected => !pours.some(actual => actual.ingredient === expected.ingredient)) ||
      new Set(pours.map(pour => pour.ingredient)).size !== pours.length) return 'ingredient'
  if (recipe.some(expected => pours.find(actual => actual.ingredient === expected.ingredient)?.drops !== expected.drops)) return 'measure'
  if (recipe.some((expected, index) => pours[index].ingredient !== expected.ingredient)) return 'order'
  return 'perfect'
}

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
