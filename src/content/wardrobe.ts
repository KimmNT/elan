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
