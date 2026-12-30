import { ingredients, maxMixDrops, validMixFormula, type Ingredient, type Pour } from '../content/perfume.ts'

/** The host owns stock and saved pours. A failed write leaves the hand and saved mixture unchanged. */
export function createMixer(options: {
  recipe: readonly Pour[]
  pours: readonly Pour[]
  held?: Pour
  pick(ingredient: Ingredient): boolean
  dispense(): boolean
  discard(): boolean
  restart(): boolean
}) {
  let pours = options.pours.map(pour => ({ ...pour }))
  let held: Ingredient | undefined = options.held?.ingredient
  let count = options.held?.drops ?? 0
  const copy = () => pours.map(pour => ({ ...pour }))
  return {
    get held() { return held },
    get count() { return count },
    get pours() { return copy() },
    pick(ingredient: Ingredient) {
      if (!ingredients.includes(ingredient) || count + pours.reduce((sum, pour) => sum + pour.drops, 0) >= maxMixDrops || (held && held !== ingredient)) return false
      if (!options.pick(ingredient)) return false
      held = ingredient
      count++
      return true
    },
    dispense() {
      if (!held || !count) return false
      const next = [...copy(), { ingredient: held, drops: count }]
      if (!validMixFormula({ recipe: options.recipe, pours: next }) || !options.dispense()) return false
      pours = next
      held = undefined
      count = 0
      return true
    },
    discard() {
      if (!count || !options.discard()) return false
      held = undefined
      count = 0
      return true
    },
    restart() {
      if (!options.restart()) return false
      pours = []
      held = undefined
      count = 0
      return true
    },
  }
}
