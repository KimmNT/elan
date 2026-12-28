import type { Helper, Item, Role, State, Team } from './api.ts'
import { balance } from '../content/salon.ts'

export const hirePrices: Record<Role, number> = {
  junior: balance.juniorPrice, senior: balance.seniorPrice, greeter: 75, cashier: 90, cleaner: 60
}
export const helperSeconds: Record<Helper, number> = { greeter: 2, cashier: 5, cleaner: 4 }

export function stationCount(s: State) {
  return s.owned.includes('fourth') ? 4 : s.owned.includes('wing') ? 3 : s.owned.includes('desk') ? 2 : 1
}

// Absolute salon seconds. Groups start at equal intervals and enter one guest per second.
// Old shifts and the tutorial keep their original even spacing until the next morning.
export function nextArrival(s: State): number {
  if (s.arrived >= s.expected) return s.duration
  const size = s.arrivalGroup
  const groups = Math.ceil(s.expected / size)
  const spacing = Math.min(1, s.duration / (groups * size))
  return s.duration * Math.floor(s.arrived / size) / groups + (s.arrived % size) * spacing
}

export function greetingSeconds(s: State) {
  return s.arrivalGroup > 1 ? 1 : helperSeconds.greeter
}

export function initialTeam(owned: Item[]): Team {
  return {
    technicians: owned.includes('tech') ? [owned.includes('senior') ? 'senior' : 'junior'] : [],
    greeter: false, cashier: false, cleaner: false, manager: false
  }
}

export function canManage(team: Team) {
  return team.technicians.length > 0 && team.greeter && team.cashier
}

/** Pass only owned businesses here; vacant rental lots have no team to manage. */
export function managersReady(stores: readonly { team: Pick<Team, 'manager'> }[]): boolean {
  return stores.every(store => store.team.manager === true)
}
