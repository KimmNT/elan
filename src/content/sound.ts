/** The Music box unlocks élan Radio and music season choices across the owner's stores. */
export const musicBoxPrice = 120 // playtest value (owner's "go", December 25): the second desk's price, under a technician

// Files and their provenance: public/assets/audio/. The build uses a relative base (--base=./); tests run outside Vite.
const base = import.meta.env?.BASE_URL ?? '/'
const audio = (name: string) => base + 'assets/audio/' + name + '.mp3'

// Vite discovers files at build time. Only the URLs are loaded eagerly, never the recordings.
// Keep each filename as the queue ID so a new build's hashed URL won't reset the player's place.
const songs = import.meta.env?.BASE_URL
  ? import.meta.glob<string>('../../music/*.{mp3,MP3,m4a,M4A,ogg,OGG,wav,WAV}', {
      eager: true, query: '?url&no-inline', import: 'default',
    })
  : {}

export const tracks = [
  { id: 'by-the-window', title: 'By the Window', src: audio('by-the-window') },
  ...Object.entries(songs).map(([path, src]) => {
    const name = path.slice(path.lastIndexOf('/') + 1)
    return { id: 'radio/' + name, title: name.slice(0, name.lastIndexOf('.')).trim() || name, src }
  }),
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
