/** Music and place sounds. The music box is bought once at the Décor store; it lets players pin a music season or follow the calendar. */
export const musicBoxPrice = 120 // playtest value (owner's "go", December 25): the second desk's price, under a technician

// Files and their provenance: public/assets/audio/. The build uses a relative base (--base=./); tests run outside Vite.
const base = import.meta.env?.BASE_URL ?? '/'
const audio = (name: string) => base + 'assets/audio/' + name + '.mp3'

/** The shared playlist, curated by the developers (no player editor). Every place plays it in its own order. */
export const tracks: { id: string; src: string }[] = [
  { id: 'by-the-window', src: audio('by-the-window') },
]
export const trackSrc = (id: string) => tracks.find(t => t.id === id)?.src

/** Where the owner can be. Each has its own song queue and a sound bed under the song. */
export type Place = 'salon' | 'street' | 'home' | 'cafe' | 'restaurant' | 'gym' | 'supply' | 'fashion' | 'decor' | 'library' | 'cityhall'
export const placeBed: Record<Place, string> = {
  salon: audio('salon'), street: audio('street'), home: audio('home'), cafe: audio('cafe'),
  restaurant: audio('restaurant'), gym: audio('gym'), supply: audio('supply'), fashion: audio('fashion'), decor: audio('decor'),
  library: audio('library'), cityhall: audio('cityhall'),
}
/** Street spots whose sound rises as the owner walks near them, on top of the street's own bed. */
export type Spot = 'park' | 'cityhall' | 'library'
export const spotBed: Record<Spot, string> = { park: audio('park'), cityhall: audio('cityhall'), library: audio('library') }
export const spots: Spot[] = ['park', 'cityhall', 'library']

/** Short game sounds, each played once per event (never for events that happened while the owner was away). */
export type Effect = 'door' | 'cap' | 'brush' | 'coins'
export const effectSrc: Record<Effect, string> = {
  door: audio('door-chime'), cap: audio('polish-cap'), brush: audio('brush-stroke'), coins: audio('checkout'),
}

/** How loud a spot is from `distance` metres away: full within `near`, silent beyond `far`, smooth between. */
export function spotLevel(distance: number, near = 4, far = 16) {
  if (!Number.isFinite(distance)) return 0
  if (distance <= near) return 1
  if (distance >= far) return 0
  const x = (far - distance) / (far - near)
  return x * x * (3 - 2 * x)
}
