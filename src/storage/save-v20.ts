import { perfumeLessons, type PerfumeLesson } from '../content/perfume.ts'
import { perfumeStore, spaStore } from '../content/uniform.ts'
import type { State } from '../game/api.ts'
import { clockMinutes } from '../game/clock.ts'
import { readServiceShop } from './save-spa.ts'
import { saveV18 } from './save-v18.ts'
import { readV19 } from './save-v19.ts'
import { readOldPerfume } from './save-perfume.ts'

export function saveV20(s: State) {
  const previous = saveV18(s)
  const shops = [s.spa, s.perfume].filter(shop => shop !== null)
  const stores = [...previous.stores, ...shops.map(shop => ({ ...shop, uniform: s.uniforms[shop.id] ?? null }))]
  return { ...previous, stores, spaLessons: s.spaLessons, spaPermit: s.spaPermit,
    perfumeLessons: s.perfumeLessons, perfumePermit: s.perfumePermit }
}

export function readV20(value: unknown, readPerfume = readOldPerfume): State | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const { perfumeLessons: passed, perfumePermit, stores, ...previous } = value as Record<string, unknown>
  if (!Array.isArray(stores) || stores.length < 1 || stores.length > 3) return null
  const state = readV19({ ...previous, stores: stores.slice(0, 1) })
  if (!state) return null
  state.perfumeLessons = Array.isArray(passed)
    ? [...new Set(passed.filter((lesson: unknown): lesson is PerfumeLesson => perfumeLessons.some(id => id === lesson)))]
    : []
  state.perfumePermit = perfumePermit === true && perfumeLessons.every(lesson => state.perfumeLessons.includes(lesson))
  if (stores.length > 1 && state.team?.manager !== true) return null
  for (const raw of stores.slice(1)) {
    if (raw?.id === spaStore && state.spaPermit && !state.spa) {
      const shop = readServiceShop(raw, state.day, spaStore)
      if (!shop || shop.lot === state.perfume?.lot) return null
      const { uniform, ...record } = shop
      state.spa = record
      if (uniform != null) state.uniforms[spaStore] = uniform
    } else if (raw?.id === perfumeStore && state.perfumePermit && !state.perfume) {
      const shop = readPerfume(raw, state.day, clockMinutes(state))
      if (!shop || shop.lot === state.spa?.lot) return null
      const { uniform, ...record } = shop
      state.perfume = record
      if (uniform != null) state.uniforms[perfumeStore] = uniform
    } else return null
  }
  if (state.spa && state.perfume && !state.spa.team.manager && !state.perfume.team.manager) return null
  return state
}
