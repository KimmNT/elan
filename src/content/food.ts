/**
 * Meals and drinks the owner buys in town and carries in the bag (Phase 4). Names stay English here and are
 * translated where they are shown.
 */
import { isTired } from './body.ts'

export type FoodPlace = 'restaurant' | 'cafe'

export type Food = {
  id: string
  name: string
  place: FoodPlace
  price: number
  hunger: number
  thirst: number
  stamina?: number
  verb: 'Eat' | 'Drink'
  /** Two colours for the small drawn icon: the dish or cup, and what is in it. */
  colors: [string, string]
}

export const foods: Food[] = [
  { id: 'noodles', name: 'Noodle soup', place: 'restaurant', price: 8, hunger: 60, thirst: 10, verb: 'Eat', colors: ['#f4efe6', '#e2a65a'] },
  { id: 'rice', name: 'Rice bowl', place: 'restaurant', price: 7, hunger: 55, thirst: 0, verb: 'Eat', colors: ['#5f7d6a', '#f6f1e4'] },
  { id: 'sandwich', name: 'Sandwich', place: 'restaurant', price: 5, hunger: 35, thirst: 0, verb: 'Eat', colors: ['#e7c48a', '#8fae6b'] },
  { id: 'tea', name: 'Iced tea', place: 'cafe', price: 3, hunger: 0, thirst: 45, verb: 'Drink', colors: ['#dfeef0', '#c98a3f'] },
  { id: 'coffee', name: 'Coffee', place: 'cafe', price: 4, hunger: 0, thirst: 40, verb: 'Drink', colors: ['#f2ece2', '#6b4632'] },
  { id: 'smoothie', name: 'Fruit smoothie', place: 'cafe', price: 5, hunger: 10, thirst: 50, verb: 'Drink', colors: ['#f4e3ea', '#e17f97'] },
  { id: 'energy', name: 'Energy drink', place: 'cafe', price: 8, hunger: 0, thirst: 10, stamina: 40, verb: 'Drink', colors: ['#17babb', '#ffcb57'] },
  { id: 'croissant', name: 'Croissant', place: 'cafe', price: 3, hunger: 20, thirst: 0, verb: 'Eat', colors: ['#f0d9a8', '#cf9447'] },
]

export const foodById = (id: string) => foods.find(food => food.id === id)

/** The bag: 4 columns by 3 rows, one item per slot, no stacking. */
export const bagColumns = 4
export const bagSize = 12

/** Below this, a stat counts as low: the owner walks slower and looks unhappy. */
export const low = 25
/** Walk speed per low stat; both low multiply. */
export const slowFactor = 0.8
/** Points lost per second of shift clock: full to low in about 2.5 shifts (thirst) and 3.5 shifts (hunger). */
export const thirstRate = 75 / 300
export const hungerRate = 75 / 420

type Needs = { hunger: number; thirst: number }
export const isLow = (value: number) => value < low
/** The owner's walk speed: 0.8 for each low stat (hunger, thirst, and Stamina when tired), so 0.64 with two. */
export const walkFactor = (s: Needs & { stamina?: number }) =>
  (isLow(s.hunger) ? slowFactor : 1) * (isLow(s.thirst) ? slowFactor : 1) * (isTired(s.stamina) ? slowFactor : 1)
export const unhappy = (s: Needs & { stamina?: number }) => isLow(s.hunger) || isLow(s.thirst) || isTired(s.stamina)

const level = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 100)
/**
 * Make a loaded save's needs usable: saves from before Phase 4 start full with an empty bag, damaged values are
 * clamped, and unknown or extra bag items are dropped, so a bad save can never block the bag.
 */
export function withNeeds<T extends object>(s: T): T {
  if (!s || typeof s !== 'object') return s
  const state = s as T & Partial<Needs> & { bag?: unknown }
  state.hunger = level(state.hunger)
  state.thirst = level(state.thirst)
  state.bag = Array.isArray(state.bag) ? state.bag.filter(id => typeof id === 'string' && !!foodById(id)).slice(0, bagSize) : []
  return s
}
