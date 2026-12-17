import type { Design, ShopItem } from '../game/api.ts'

export const services = {
  classic: { base: 20, tip: 5, reputation: 1, seconds: 8, seniorSeconds: 5 },
  gel: { base: 35, tip: 10, reputation: 2, seconds: 12, seniorSeconds: 8 }
}
export const balance = {
  startingCash: 30, duration: 120, noon: 45, patience: 65, speed: 0.625, staffQuality: 90, seniorQuality: 98,
  juniorPrice: 150, seniorPrice: 300,
  thresholds: [0, 3, 5, 8, 12, 20, 35]
}
export const shop: ShopItem[] = [
  { id: 'blush', name: 'Blush leaves', level: 1, price: 12, description: 'Rose foliage in clay pots throughout the salon.' },
  { id: 'silver', name: 'Silver blue', level: 1, price: 16, description: 'Blue leaves in glazed pots throughout the salon.' },
  { id: 'decor', name: 'After the Rain décor', price: 30, level: 2, description: 'Add flowers to the counter. A current seasonal display attracts one extra guest. An expired one costs a guest.' },
  { id: 'lamp', name: 'Brass lamp', price: 45, level: 2, description: 'Swap the sage lamp for warm brass from After the Rain.' },
  { id: 'speed', name: 'Faster tools', price: 80, level: 4, description: 'Cut classic and gel times to 5s and 8s for juniors or 4s and 5s for seniors.' },
  { id: 'tech', name: 'Junior technician', price: balance.juniorPrice, level: 4, description: '90% technique. Classic takes 8s and gel takes 12s.' },
  { id: 'senior', name: 'Senior technician', price: balance.seniorPrice, level: 4, description: '98% technique. Classic takes 5s and gel takes 8s.' },
  { id: 'desk', name: 'Adjoining room', price: 120, level: 5, description: 'Open a second desk so you and a technician can work together.' }
]

function profile(name: string, favorites: string[], id: string, title: string, shade: string, color: string) {
  return { name, favorites, favorite: { id, name: title, shade, color, accent: 'Plain', tags: favorites.slice(1) } }
}

export const people = [
  profile('Lily', ['Cats', 'Quiet afternoons', 'Sweet treats'], 'tea','Milk Tea','Caramel nude','#cd9472'),
  profile('Mia', ['Flowers', 'Garden walks', 'Peaches'], 'orchard','Peach Blossom','Peach','#ffab78'),
  profile('Annie', ['Hearts', 'Love letters', 'Ballet'], 'satin','Satin Ribbon','Bare pink','#e6aca4'),
  profile('Lucy', ['Cats', 'Fresh herbs', 'Rain'], 'mint','Mint Mist','Mint','#8fcaba'),
  profile('Violet', ['Flowers', 'Stargazing', 'Midnight skies'], 'dusk','Blue Hour','Midnight ink','#302935'),
  profile('Grace', ['Dogs', 'Ocean waves', 'Beach walks'], 'coast','Sea Glass','Jade','#69baa4'),
  profile('Hannah', ['Rabbits', 'Matcha', 'Picnics'], 'matcha','Matcha Picnic','Pistachio','#afc98b'),
  profile('Chloe', ['Rain', 'Music', 'Jazz cafés'], 'jazz','Late Latte','Amber jelly','#bf7540'),
  profile('Nora', ['Hearts', 'Dancing', 'Cherries'], 'swing','Cherry Swing','Cherry','#c83650')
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
  const favorite = (people.find(p => p.favorite.tags.every(tag => favorites.includes(tag))) ?? people[0]).favorite
  const wild = { id: 'neon', name: 'Neon Pop', color: '#fa469c', shade: 'Hot pink', accent: 'Glitter', tags: ['Music', 'Dancing'] }
  const seasonal = event === 'Christmas'
    ? { id: 'snow', name: 'Snow Paws', color: '#c2d5eb', shade: 'Silver blue', accent: 'Paw prints', tags: ['Cats'] }
    : event === 'Halloween'
      ? { id: 'moon', name: 'Midnight Cat', color: '#9475bd', shade: 'Plum', accent: 'Paw prints', tags: ['Cats'] }
      : { id: 'rain', name: 'First Shower', color: '#779eaf', shade: 'Slate blue', accent: 'Raindrops', tags: ['Rain'] }
  return [favorite, wild, { ...seasonal, event }]
}
