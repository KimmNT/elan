import { isLesson, lessons } from '../content/study.ts'
import type { State } from '../game/api.ts'
import { spaStore } from '../content/uniform.ts'
import { readV18 } from './save-v18.ts'
import { readServiceShop } from './save-spa.ts'

export function readV19(value: unknown): State | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const { spaLessons, spaPermit, stores, ...previous } = value as Record<string, unknown>
  if (!Array.isArray(stores) || stores.length < 1 || stores.length > 2) return null
  const state = readV18({ ...previous, stores: stores.slice(0, 1) })
  if (!state) return null
  state.spaLessons = Array.isArray(spaLessons) ? [...new Set(spaLessons.filter(isLesson))] : []
  state.spaPermit = spaPermit === true && lessons.every(lesson => state.spaLessons.includes(lesson))
  if (stores.length === 2) {
    const shop = readServiceShop(stores[1], state.day, spaStore)
    if (!shop || shop.lot !== 'shop' || !state.spaPermit || state.team?.manager !== true) return null
    const { uniform, ...spa } = shop
    state.spa = spa
    if (uniform != null) state.uniforms[spaStore] = uniform
  }
  return state
}
