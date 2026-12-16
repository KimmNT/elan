import { World } from './scene.ts'
export { shopImage } from './shop-image.ts'

export interface WorldState {
  guests: { id: number; person: number; place: 'door' | 'bench' | 'desk' | 'till'; index: number }[]
  secondDesk: boolean
  staff: boolean
  decor: boolean
  lamp?: boolean
  technicianDesk?: number
  dry?: boolean
  petted?: boolean
  dirt?: number[]
  decorSpot?: 'counter' | 'shelf' | 'desk'
  display?: string | null
}

export interface SalonWorld {
  sync(state: WorldState): void
  update(dt: number, paused: boolean): void
  arrived(id: number): boolean
  target(id: string): { x: number; y: number; near: boolean } | null
  dispose(): void
}

/** target() returns viewport CSS coordinates for fixed-position prompts. */
export function createWorld(canvas: HTMLCanvasElement, onAction: (target: string) => void): SalonWorld {
  return new World(canvas, onAction)
}
