import type { Design, ShopItem } from '../game/api.ts'

export const services = {
  classic: { base: 20, tip: 5, reputation: 1, seconds: 8 },
  gel: { base: 35, tip: 10, reputation: 2, seconds: 12 }
}
export const balance = {
  startingCash: 30, duration: 120, noon: 45, patience: 65, speed: 0.625, staffQuality: 90,
  thresholds: [0, 3, 5, 8, 12, 20, 35]
}
export const shop: ShopItem[] = [
  { id: 'decor', name: 'After the Rain décor', price: 30, level: 2, description: 'Refresh the shelf. A current indoor display attracts one extra guest. An expired one costs a guest.' },
  { id: 'lamp', name: 'Brass lamp', price: 45, level: 2, description: 'Swap the sage lamp for warm brass from After the Rain.' },
  { id: 'speed', name: 'Faster tools', price: 80, level: 4, description: 'Shorten technician appointments to 5s for classic or 8s for gel.' },
  { id: 'tech', name: 'Hire a technician', price: 150, level: 4, description: 'Automatically serve direct requests that match your lookbook.' },
  { id: 'desk', name: 'Adjoining room', price: 120, level: 5, description: 'Open a second desk so you and a technician can work together.' }
]

export const people = [
  { name: 'Lily', favorites: ['Cats', 'Quiet afternoons', 'Sweet treats'] },
  { name: 'Mia', favorites: ['Flowers', 'Quiet afternoons', 'Sweet treats'] },
  { name: 'Annie', favorites: ['Hearts', 'Quiet afternoons', 'Sweet treats'] },
  { name: 'Lucy', favorites: ['Cats', 'Fresh herbs', 'Rain'] },
  { name: 'Violet', favorites: ['Flowers', 'Fresh herbs', 'Rain'] },
  { name: 'Grace', favorites: ['Hearts', 'Fresh herbs', 'Rain'] },
  { name: 'Hannah', favorites: ['Cats', 'Quiet afternoons', 'Sweet treats'] },
  { name: 'Chloe', favorites: ['Flowers', 'Fresh herbs', 'Rain'] },
  { name: 'Nora', favorites: ['Hearts', 'Quiet afternoons', 'Sweet treats'] }
]

export const colors = [
  ['Rose pink', '#e96f91'], ['Peach', '#ffab78'], ['Lavender', '#ab90dc'],
  ['Jade', '#69baa4'], ['Cherry', '#c83650'], ['Sky blue', '#82bced']
] as const
export const accents = ['Plain', 'Glitter', 'Daisies', 'Hearts']
export function polish(index: number, accent = 0): Design {
  const [shade, color] = colors[index]
  return { id: 'polish-' + index + '-' + accent, name: shade + (accent ? ' · ' + accents[accent] : ''),
    color, shade, accent: accents[accent], tags: [] }
}

export function season(now: number) {
  const month = new Date(now).getUTCMonth()
  return month === 11 ? 'Christmas' : month === 9 ? 'Halloween' : 'Rainy season'
}

export function recommendations(favorites: string[], event: string): Design[] {
  const favorite = favorites.includes('Sweet treats')
    ? { id: 'tea', name: 'Milk Tea', color: '#cd9472', shade: 'Caramel nude', accent: 'Plain', tags: ['Sweet treats', 'Quiet afternoons'] }
    : { id: 'mint', name: 'Mint Mist', color: '#8fcaba', shade: 'Mint', accent: 'Plain', tags: ['Fresh herbs', 'Rain'] }
  const wild = { id: 'neon', name: 'Neon Pop', color: '#fa469c', shade: 'Hot pink', accent: 'Glitter', tags: ['Music', 'Dancing'] }
  const seasonal = event === 'Christmas'
    ? { id: 'snow', name: 'Snow Paws', color: '#c2d5eb', shade: 'Silver blue', accent: 'Paw prints', tags: ['Cats'] }
    : event === 'Halloween'
      ? { id: 'moon', name: 'Midnight Cat', color: '#9475bd', shade: 'Plum', accent: 'Paw prints', tags: ['Cats'] }
      : { id: 'rain', name: 'First Shower', color: '#779eaf', shade: 'Slate blue', accent: 'Raindrops', tags: ['Rain'] }
  return [favorite, wild, { ...seasonal, event }]
}
