export const pets = {
  cat: { kind: 'Ginger cat', name: 'Ginger' },
  kitten: { kind: 'Tuxedo kitten', name: 'Pip' },
  dog: { kind: 'Puppy', name: 'Biscuit' },
  rabbit: { kind: 'Rabbit', name: 'Clover' }
}
export type Pet = keyof typeof pets
export const petIds = Object.keys(pets) as Pet[]
export function validName(name: string) {
  return typeof name === 'string' && name.trim().length > 0 && name.length <= 18 && !/[<>\x00-\x1f]/.test(name)
}

export const styles = { sage: 'Garden green', blush: 'Blush leaves', silver: 'Silver blue' }
export type PlantStyle = keyof typeof styles
export const pots = {
  plant: 'Tall plant', window: 'Window plant', benchPot: 'Bench plant', tillPot: 'Floor plant',
  shelfPot: 'Shelf plant', cabinetPot: 'Cabinet plant', counterPot: 'Counter plant',
  deskPot: 'Desk plant', secondPot: 'Second desk plant', thirdPot: 'Third desk plant', fourthPot: 'Fourth desk plant',
  arrangement: 'Display'
}
export type Pot = keyof typeof pots
export const potIds = Object.keys(pots) as Pot[]
export const isPot = (id: string): id is Pot => Object.hasOwn(pots, id)
export const isPet = (id: string): id is Pet => Object.hasOwn(pets, id)
/** Whether the salon shows this plant: a desk's plant comes with its desk, the display with the décor. */
export function visiblePot(id: Pot, stations: number, decor: boolean) {
  if (id === 'arrangement') return decor
  if (id === 'secondPot') return stations >= 2
  if (id === 'thirdPot') return stations >= 3
  if (id === 'fourthPot') return stations >= 4
  return true
}

const hash = (n: number) => {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return (x ^ (x >>> 16)) >>> 0
}
/**
 * When a plant wilts on a shop day, as a share of the shift. Every plant has its own slot, spread evenly from a little
 * after opening to well before closing and shuffled each day, so one or two are thirsty at a time and the order differs
 * from day to day. The same day always gives the same times (a reload changes nothing).
 */
export function wiltShare(day: number, id: Pot) {
  const order = [...potIds].sort((a, b) => hash(day * 131 + potIds.indexOf(a)) - hash(day * 131 + potIds.indexOf(b)))
  return 0.08 + 0.78 * (order.indexOf(id) + 0.5) / potIds.length
}

/** Spare one in five opportunities, rotating the spared ordinal each day. Ordinals start at zero. */
export function cleanerSpares(day: number, ordinal: number) {
  return (day + ordinal) % 5 === 0
}

/** The floor's dirty spots: eight over the salon, two more once the wing is open. */
export function floorSpots(stations: number) {
  return Array.from({ length: stations >= 3 ? 10 : 8 }, (_, i) => i)
}
export type DirtSpot = `dirt${number}`
