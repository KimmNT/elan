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
  deskPot: 'Desk plant', secondPot: 'Second desk plant', arrangement: 'Display'
}
export type Pot = keyof typeof pots
export const potIds = Object.keys(pots) as Pot[]
export const isPot = (id: string): id is Pot => Object.hasOwn(pots, id)
export const isPet = (id: string): id is Pet => Object.hasOwn(pets, id)
export function visiblePot(id: Pot, secondDesk: boolean, decor: boolean, spot?: string) {
  if (id === 'arrangement') return decor
  if (id === 'deskPot') return !decor || spot !== 'desk'
  if (id === 'secondPot') return secondDesk
  return true
}
