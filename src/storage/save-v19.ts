import { isLesson, lessons } from '../content/study.ts'
import type { State } from '../game/api.ts'
import { readV18, saveV18 } from './save-v18.ts'

/** Extend v18's owner-wide fields without changing its strict reader or store layout. */
export function saveV19(s: State) {
  return { ...saveV18(s), spaLessons: s.spaLessons, spaPermit: s.spaPermit }
}

export function readV19(value: unknown): State | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const { spaLessons, spaPermit, ...previous } = value as Record<string, unknown>
  const state = readV18(previous)
  if (!state) return null
  state.spaLessons = Array.isArray(spaLessons) ? [...new Set(spaLessons.filter(isLesson))] : []
  state.spaPermit = spaPermit === true && lessons.every(lesson => state.spaLessons.includes(lesson))
  return state
}
