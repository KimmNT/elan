import type { Design, ShopItem } from '../game/api.ts'

export const services = {
  classic: { base: 20, tip: 5, reputation: 1, seconds: 13, seniorSeconds: 10 },
  gel: { base: 35, tip: 10, reputation: 2, seconds: 17, seniorSeconds: 13 }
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
  { id: 'speed', name: 'Faster tools', price: 80, level: 4, description: 'Cut classic and gel times to 9s and 11s for juniors or 7s and 9s for seniors.' },
  { id: 'tech', name: 'Junior technician', price: balance.juniorPrice, level: 4, description: '90% technique. Classic takes 13s and gel takes 17s.' },
  { id: 'senior', name: 'Senior technician', price: balance.seniorPrice, level: 4, description: '98% technique. Classic takes 10s and gel takes 13s.' },
  { id: 'desk', name: 'Second desk', price: 120, level: 5, description: 'Serve two guests at once.' },
  { id: 'wing', name: 'Salon expansion', price: 180, level: 5, description: 'Add a new wing with a third manicure desk. Requires the second desk.' },
  { id: 'fourth', name: 'Fourth desk', price: 140, level: 6, description: 'Add a fourth manicure desk in the new wing.' }
]

function profile(name: string, favorites: string[], id: string, title: string, shade: string, color: string,
  styles: string[], man = false) {
  return { name, favorites, styles, man, favorite: { id, name: title, shade, color, accent: 'Plain', tags: favorites.slice(1) } }
}

// `styles` are the recipe IDs each guest asks for when they know what they want, in order of preference.
export const people = [
  profile('Lily', ['Cats', 'Quiet afternoons', 'Sweet treats'], 'tea','Milk Tea','Caramel nude','#cd9472',
    ['glazed', 'milk', 'minimal', 'cat']),
  profile('Mia', ['Flowers', 'Garden walks', 'Peaches'], 'orchard','Peach Blossom','Peach','#ffab78',
    ['bloom', 'ombre', 'aura', 'soap']),
  profile('Annie', ['Hearts', 'Love letters', 'Ballet'], 'satin','Satin Ribbon','Bare pink','#e6aca4',
    ['coquette', 'french', 'kawaii', 'lip']),
  profile('Lucy', ['Cats', 'Fresh herbs', 'Rain'], 'mint','Mint Mist','Mint','#8fcaba',
    ['cat', 'jelly', 'clean', 'aura']),
  profile('Violet', ['Flowers', 'Stargazing', 'Midnight skies'], 'dusk','Blue Hour','Midnight ink','#302935',
    ['y2k', 'chrome', 'bloom', 'marble']),
  profile('Grace', ['Dogs', 'Ocean waves', 'Beach walks'], 'coast','Sea Glass','Jade','#69baa4',
    ['ombre', 'glazed', 'swirl', 'micro']),
  profile('Hannah', ['Rabbits', 'Matcha', 'Picnics'], 'matcha','Matcha Picnic','Pistachio','#afc98b',
    ['kawaii', 'check', 'matte', 'soap']),
  profile('Chloe', ['Rain', 'Music', 'Jazz cafés'], 'jazz','Late Latte','Amber jelly','#bf7540',
    ['tortoise', 'goth', 'animal', 'metal']),
  profile('Nora', ['Hearts', 'Dancing', 'Cherries'], 'swing','Cherry Swing','Cherry','#c83650',
    ['junk', 'bling', 'y2k', 'lip']),
  profile('Ella', ['Books', 'Botanical gardens', 'Tea'], 'fern','Fern Tea','Soft sage','#a1b697',
    ['minimal', 'clean', 'micro', 'glazed']),
  profile('Ruby', ['Music', 'Concerts', 'Red velvet'], 'encore','Velvet Encore','Ruby red','#ad3248',
    ['goth', 'metal', 'chrome', 'jelly']),
  profile('Sophie', ['Flowers', 'Baking', 'Vanilla'], 'cream','Vanilla Cream','Buttercream','#efd6ac',
    ['milk', 'coquette', 'french', 'bloom']),
  profile('Ivy', ['Cats', 'Watercolors', 'Sunsets'], 'sunset','Sunset Wash','Soft apricot','#f59f85',
    ['aura', 'swirl', 'ombre', 'cat']),
  profile('Alice', ['Jazz', 'Moonlight', 'Pearls'], 'pearl','Moonlit Pearls','Pearl grey','#b7bdcd',
    ['glazed', 'bling', 'marble', 'sculpt']),
  profile('Daisy', ['Dogs', 'Picnics', 'Lemonade'], 'lemon','Picnic Lemonade','Lemon cream','#f7df8c',
    ['check', 'kawaii', 'lip', 'animal']),
  // Men order from the same menu, leaning towards plain, clean, matte and dark sets, each with one warmer style.
  profile('Ethan', ['Football', 'Coffee', 'Vinyl records'], 'espresso','Espresso Shot','Espresso','#4a3328',
    ['matte', 'minimal', 'tortoise', 'marble'], true),
  profile('Leo', ['Cats', 'Skateboards', 'Comics'], 'graphite','Graphite Line','Graphite','#55585e',
    ['chrome', 'matte', 'cat', 'check'], true),
  profile('Marcus', ['Jazz', 'Cooking', 'Old films'], 'oxblood','Oxblood','Oxblood','#5e1f2a',
    ['goth', 'metal', 'matte', 'french'], true),
  profile('Owen', ['Dogs', 'Hiking', 'Rain'], 'moss','Moss Trail','Moss','#6f7f55',
    ['clean', 'matte', 'marble', 'micro'], true),
  profile('Daniel', ['Books', 'Tea', 'Chess'], 'ivory','Ivory Page','Ivory','#e9e2cf',
    ['minimal', 'clean', 'glazed', 'french'], true),
  profile('Theo', ['Music', 'Concerts', 'Neon signs'], 'midnight','Midnight Set','Midnight blue','#232c4a',
    ['chrome', 'y2k', 'metal', 'swirl'], true),
  profile('Jamie', ['Flowers', 'Painting', 'Sunsets'], 'clay','Terracotta','Terracotta','#b9643f',
    ['ombre', 'bloom', 'aura', 'matte'], true),
  profile('Sam', ['Ocean waves', 'Surfing', 'Lemonade'], 'tide','Tide Pool','Teal','#2f7f86',
    ['jelly', 'glazed', 'ombre', 'chrome'], true)
]

/** Three nail styles trend with each weekly room collection, and guests ask for them more often. */
export const trending: Record<string, string[]> = {
  'Opening Day': ['minimal', 'lip', 'french'],
  'After the Rain': ['aura', 'jelly', 'glazed'],
  Noir: ['chrome', 'cat', 'goth']
}
export const trendPremium = 10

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
