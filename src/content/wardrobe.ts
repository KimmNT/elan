export type Slot = 'skin' | 'eyes' | 'hair' | 'hairColor' | 'top' | 'bottoms' | 'shoes' | 'head' | 'wrist'

export type Look = {
  gender: 'female' | 'male'
  skin: string
  eyes: string
  hair: string
  hairColor: string
  top: string
  bottoms: string
  shoes: string
  apron: boolean
  head: string | null
  wrist: string[]
}

export type WardrobeItem = {
  id: string
  slot: Slot
  name: string
  price: number
  level: number
  colors: number[]
  style?: string
  // A colourway's colour and garment, so a translated name can put them in that language's order.
  colorway?: [color: string, garment: string]
}

function item(slot: Slot, id: string, name: string, colors: number[], price = 0, level = 1): WardrobeItem {
  return { id, slot, name, price, level, colors }
}

// The first swatch is the main material. Extra colors are trim and details.
export const wardrobeItems: WardrobeItem[] = [
  item('skin', 'ivory', 'Ivory', [0xf3cdb6]),
  item('skin', 'peach', 'Peach', [0xe5b69a]),
  item('skin', 'sand', 'Warm sand', [0xd49b75]),
  item('skin', 'bronze', 'Bronze', [0xb67a57]),
  item('skin', 'umber', 'Umber', [0x8e563e]),
  item('skin', 'mahogany', 'Deep mahogany', [0x603a30]),

  item('eyes', 'brown', 'Dark brown', [0x3a2525]),
  item('eyes', 'hazel', 'Hazel', [0x76512b]),
  item('eyes', 'green', 'Forest green', [0x365345]),
  item('eyes', 'blue', 'Blue grey', [0x405b77]),

  item('hair', 'bun', 'High bun', [0x382c30]),
  item('hair', 'crop', 'Short crop', [0x382c30]),
  item('hair', 'bob', 'Shoulder bob', [0x382c30]),
  item('hair', 'pony', 'High ponytail', [0x382c30], 35),
  item('hair', 'waves', 'Long waves', [0x382c30], 40),
  item('hair', 'curls', 'Curly crop', [0x382c30], 45, 2),
  item('hair', 'braid', 'Braided crown', [0x382c30], 60, 3),
  item('hair', 'pixie', 'Pixie cut', [0x382c30], 25),
  item('hair', 'lob', 'Wavy lob', [0x382c30], 30),
  item('hair', 'long', 'Long straight', [0x382c30], 35),
  item('hair', 'pigtails', 'Low pigtails', [0x382c30], 35),
  item('hair', 'chignon', 'Low chignon', [0x382c30], 40, 2),
  item('hair', 'halfup', 'Half-up waves', [0x382c30], 45, 2),
  item('hair', 'spacebuns', 'Space buns', [0x382c30], 50, 2),
  item('hair', 'sidebraid', 'Side braid', [0x382c30], 55, 3),

  item('hairColor', 'black', 'Soft black', [0x241f24]),
  item('hairColor', 'espresso', 'Espresso', [0x382c30]),
  item('hairColor', 'chestnut', 'Chestnut', [0x724735]),
  item('hairColor', 'copper', 'Copper', [0xa65331]),
  item('hairColor', 'blonde', 'Honey blonde', [0xd6ac6c]),
  item('hairColor', 'ash', 'Ash grey', [0xaaa29f]),
  item('hairColor', 'pink', 'Candy pink', [0xe773a1], 30, 2),
  item('hairColor', 'violet', 'Violet', [0x965bd0], 30, 2),
  item('hairColor', 'teal', 'Lagoon teal', [0x209c9b], 30, 2),
  item('hairColor', 'coral', 'Coral red', [0xe95448], 30, 2),

  item('head', 'bow', 'Pink ribbon bow', [0xeaa998, 0xfce3b7]),
  item('head', 'pearl', 'Pearl clip', [0xffefd9, 0xc89a57], 15),
  item('head', 'claw', 'Claw clip', [0xa05234, 0xe0a764], 18),
  item('head', 'band', 'Headband', [0x829b88, 0xe0d6b8], 20),
  item('head', 'flower', 'Flower pin', [0xee98aa, 0xffd474], 22, 2),

  item('wrist', 'beads', 'Beaded bracelet', [0x78bfb6, 0xffdfc1], 14),
  item('wrist', 'gold', 'Gold bracelet', [0xe3b251, 0xffdf8d], 25, 2),
  item('wrist', 'watch', 'Leather watch', [0x49372e, 0xf9d18b, 0xfff1dc], 30, 2),

  item('top', 'charcoal', 'Charcoal top', [0x514a46]),
  item('top', 'stripes', 'Striped shirt', [0xf7e8ce, 0x415871], 40),
  item('top', 'knit', 'Knit sweater', [0xb96958, 0xe09278], 45),
  item('top', 'wrap', 'Wrap blouse', [0x955772, 0xe0a7b6], 55, 3),
  item('top', 'cardigan', 'Cardigan', [0x708875, 0xf6e4ce, 0xc9a35d], 60, 3),

  item('bottoms', 'slate', 'Slate trousers', [0x595e5f]),
  item('bottoms', 'denim', 'Denim jeans', [0x4b6d8e, 0x87a6bd], 35),
  item('bottoms', 'skirt', 'Pleated skirt', [0x935a61, 0x73414b], 40, 2),
  item('bottoms', 'wide', 'Wide trousers', [0xc19776, 0x976b54], 45, 3),

  item('shoes', 'cream', 'Cream sneakers', [0xeadbc5, 0xfff2df]),
  item('shoes', 'flats', 'Ballet flats', [0xc67f86, 0xf5bab6], 25),
  item('shoes', 'loafers', 'Loafers', [0x653f32, 0xd1a55b], 30),
  item('shoes', 'boots', 'Ankle boots', [0x372e35, 0x74513e], 45, 2)
]

// Each colorway is a separate owned item, sharing a modeled silhouette.
const colorways: [Slot, string, string, string, [number, number][], number, number][] = [
  ['top', 'polo', 'Collared polo', 'polo', [[0xe7d6bb,0x667c69],[0x526e80,0xe6d7c5],[0xb76567,0xf1d6be]], 45, 1],
  ['top', 'vest', 'Layered vest', 'vest', [[0x657c6a,0xf4e8d1],[0x795e70,0xf4e8d1],[0x52687d,0xe7d8c1]], 55, 2],
  ['top', 'hoodie', 'Soft hoodie', 'hoodie', [[0xb77f83,0xe9c6bb],[0x708b87,0xd9dfc9],[0x716b84,0xd5c9d5]], 55, 2],
  ['top', 'tunic', 'Belted tunic', 'tunic', [[0xb98c68,0x76533f],[0x777e65,0xe1caa7],[0x556e7b,0xdac6a5]], 60, 3],
  ['bottoms', 'midi', 'Flared midi skirt', 'midi', [[0x877788,0xd9bdad],[0x6f8274,0xc8b79e],[0xb78273,0xe4c6ac]], 50, 2],
  ['bottoms', 'shorts', 'Tailored shorts', 'shorts', [[0xc5a785,0x917455],[0x64776f,0xc3b69c],[0x626b7b,0xb7b3a3]], 40, 1],
  ['bottoms', 'palazzo', 'Palazzo trousers', 'palazzo', [[0xc6a586,0x876f5e],[0x718379,0xd8cab1],[0x776b7d,0xd0b7ae]], 55, 3],
  ['bottoms', 'jogger', 'Cuffed joggers', 'jogger', [[0x929185,0xd3c9b9],[0x6c7f83,0xc8d1c5],[0xa67c7d,0xe2c5ba]], 40, 1],
  ['shoes', 'sandal', 'Strappy sandals', 'sandal', [[0xa96857,0xe6c7a0],[0x6c8177,0xe5d5bd],[0xb59268,0xf5e2c5]], 30, 1],
  ['shoes', 'hightop', 'High-top sneakers', 'hightop', [[0x657c78,0xf4e5d0],[0x906c78,0xf4e5d0],[0x60758a,0xf4e5d0]], 40, 2],
  ['shoes', 'chelsea', 'Chelsea boots', 'chelsea', [[0x695248,0xc49b76],[0x796c62,0xd7b99c],[0x465a57,0xb8a68f]], 50, 2],
  ['shoes', 'maryjane', 'Mary Janes', 'maryjane', [[0x794e5a,0xd7ae73],[0x586d65,0xd7ae73],[0x5e596b,0xd7ae73]], 35, 1],
  ['head', 'starclip', 'Star clip', 'star', [[0xd9af65,0xffe6a8],[0xd495a4,0xf9d2c4],[0x829e9a,0xe4dfc8]], 20, 1],
  ['head', 'ribbon', 'Ribbon headband', 'ribbon', [[0x9b747b,0xf2ddc4],[0x728d80,0xf2ddc4],[0x6c7b94,0xf2ddc4]], 22, 1],
  ['head', 'leafclip', 'Leaf barrette', 'leaf', [[0xb49a60,0xf3dfad],[0x73917e,0xdce8cb],[0xc18a78,0xf6d5b5]], 24, 2],
  ['wrist', 'cuff', 'Enamel cuff', 'cuff', [[0x79a49b,0xe1bb76],[0xc48289,0xe1bb76],[0x8790ac,0xe1bb76]], 22, 1],
  ['wrist', 'cord', 'Charm bracelet', 'cord', [[0xa06b70,0xe4bd7d],[0x6f8c7a,0xe4bd7d],[0x627a96,0xe4bd7d]], 18, 1],
]
const colorwayNames: Record<string, string[]> = {
  polo: ['Ivory', 'Harbor', 'Rose'], vest: ['Sage', 'Plum', 'Harbor'],
  hoodie: ['Rose', 'Sage', 'Lavender'], tunic: ['Clay', 'Olive', 'Harbor'],
  midi: ['Lavender', 'Sage', 'Clay'], shorts: ['Sand', 'Sage', 'Harbor'],
  palazzo: ['Sand', 'Sage', 'Plum'], jogger: ['Stone', 'Harbor', 'Rose'],
  sandal: ['Clay', 'Sage', 'Sand'], hightop: ['Sage', 'Rose', 'Harbor'],
  chelsea: ['Cocoa', 'Stone', 'Sage'], maryjane: ['Plum', 'Sage', 'Lavender'],
  starclip: ['Gold', 'Rose', 'Sage'], ribbon: ['Rose', 'Sage', 'Harbor'],
  leafclip: ['Gold', 'Sage', 'Clay'], cuff: ['Sage', 'Rose', 'Lavender'],
  cord: ['Rose', 'Sage', 'Harbor']
}
for (const [slot, prefix, name, style, colors, price, level] of colorways) {
  for (const [index, palette] of colors.entries()) {
    const colorName = colorwayNames[prefix][index]
    wardrobeItems.push({ ...item(slot, `${prefix}-${index + 1}`, `${colorName} ${name.toLowerCase()}`, palette, price, level), style,
      colorway: [colorName, name] })
  }
}
for (const [id, name, color] of [
  ['hair-plum','Plum',0x70465d], ['hair-mocha','Mocha',0x675047], ['hair-auburn','Auburn',0x8b4a3b],
  ['hair-rosewood','Rosewood',0x9b6872], ['hair-lavender','Lavender',0xb3a0c8], ['hair-silver','Silver',0xc5c2bd],
  ['hair-mint','Mint',0x9dc3ad], ['hair-ocean','Ocean blue',0x577e99], ['hair-sand','Sandy blonde',0xc8af83],
  ['hair-gold','Golden blonde',0xc99752], ['hair-wine','Burgundy',0x773d4b], ['hair-forest','Deep green',0x496b5c]
] as [string, string, number][]) wardrobeItems.push(item('hairColor', id, name, [color], 30, 2))

export function defaultLook(gender: Look['gender']): Look {
  return {
    gender, skin: 'peach', eyes: 'brown', hair: gender === 'female' ? 'bun' : 'crop',
    hairColor: 'espresso', top: 'charcoal', bottoms: 'slate', shoes: 'cream',
    apron: true, head: gender === 'female' ? 'bow' : null, wrist: []
  }
}

export function ownerName(value: unknown): string | null {
  if (typeof value !== 'string' || /[<>\p{Cc}\p{Cs}]/u.test(value)) return null
  const trimmed = value.trim()
  return trimmed && [...trimmed].length <= 24 ? trimmed : null
}

const catalog = new Map(wardrobeItems.map(entry => [entry.id, entry]))
export function fashionItem(id: string) {
  return catalog.get(id)
}

const required = ['skin', 'eyes', 'hair', 'hairColor', 'top', 'bottoms', 'shoes'] as const

export function validLook(look: Look, wardrobe: string[]): boolean {
  if (!look || (look.gender !== 'female' && look.gender !== 'male') || typeof look.apron !== 'boolean'
      || !Array.isArray(look.wrist) || look.wrist.length > 2 || new Set(look.wrist).size !== look.wrist.length) return false
  const wearable = (slot: Slot, id: string) => {
    const entry = fashionItem(id)
    return entry?.slot === slot && (entry.price === 0 || wardrobe.includes(id))
  }
  return required.every(slot => wearable(slot, look[slot]))
    && (look.head === null || wearable('head', look.head))
    && [...look.wrist].every(id => wearable('wrist', id))
}
