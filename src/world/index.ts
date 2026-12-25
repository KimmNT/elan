import type { Pet, PlantStyle, Pot } from '../content/home.ts'
import type { Look } from '../content/wardrobe.ts'
import { World } from './scene.ts'
import type { StaffOutfit } from './people.ts'
import type { Tap } from './tap.ts'
export { shopImage } from './shop-image.ts'
export { createOwnerPreview } from './owner-preview.ts'

export interface WorldState {
  guests: { id: number; person: number; man: boolean; place: 'door' | 'bench' | 'desk' | 'till'; index: number }[]
  stationCount: number
  technicians: { desk?: number; senior: boolean }[]
  greeter: boolean
  cashier: boolean
  cleaner: boolean
  rightClick: boolean
  decor: boolean
  lamp?: boolean
  dry?: Pot[] // wilting plants, longest dry first
  pets?: Pet[]
  cuddled?: Pet[]
  plants?: PlantStyle
  dirt?: number[]
  display?: string | null
  wall?: string
  wallHex?: string
  floor?: string
  look?: Look | null
  /** The store's staff uniform and apron colours once bought; none keeps the role aprons and guest clothes. */
  staffOutfit?: StaffOutfit | null
  /** After hours: staff drawn for the first time now (the owner came back in) have already gone home. */
  closed?: boolean
  /** Phase 4: the owner's walk speed (0.8 per low need) and whether they frown. */
  walk?: number
  unhappy?: boolean
}

export interface SalonWorld {
  sync(state: WorldState): void
  update(dt: number, paused: boolean, minutes: number, closed: boolean): void // minutes: the salon clock (clockMinutes)
  departing(): boolean
  takeWalked(): number // metres the owner walked since the last call, then zero
  release(): void // the bag opened: drop held keys and a queued walk
  sweep(id: string, done: () => void): void
  arrived(id: number): boolean
  target(id: string): { x: number; y: number; near: boolean } | null
  approach(id: string): boolean // walk to a thing's stand spot (a tapped label out of reach); false if there is no way
  dispose(): void
}

/**
 * target() returns viewport CSS coordinates for fixed-position prompts. `canTap` says whether a finger tap may walk now
 * (not while painting, with a card or the bag open, or during a transition).
 */
export function createWorld(canvas: HTMLCanvasElement, onAction: (target: string) => void,
  canTap?: () => boolean, tap?: Tap): SalonWorld {
  return new World(canvas, onAction, canTap, tap)
}
