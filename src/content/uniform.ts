import { guestClothes } from './guest-clothes.ts'
import { wardrobeItems } from './wardrobe.ts'

/** The colours a store's staff wear, as the world draws them: top and trousers, and apron (hex). */
export type StaffOutfit = { clothes: number, apron: number }

/** A staff colour: a stable id (what a save stores, never the hex), a player-facing name and the colour itself. */
export type StaffColour = { id: string, name: string, hex: number }
/** One store's staff look: a uniform (clothes) colour id and an apron colour id. */
export type UniformPair = { uniform: string, apron: string }

// Reserved apart from every colour a guest, townsperson or the owner's wardrobe can wear (see isStaffColour), and from each other.
export const uniformColours: StaffColour[] = [
  { id: 'royal', name: 'Royal blue', hex: 0x2f5fc4 },
  { id: 'sky', name: 'Sky blue', hex: 0x4aa8e8 },
  { id: 'teal', name: 'Teal', hex: 0x0f9aa8 },
  { id: 'emerald', name: 'Emerald', hex: 0x137a4f },
  { id: 'green', name: 'Bright green', hex: 0x2fb344 },
  { id: 'purple', name: 'Purple', hex: 0x6a3fb5 },
  { id: 'magenta', name: 'Magenta', hex: 0xb0207f },
  { id: 'sunflower', name: 'Sunflower', hex: 0xd4bd0a }
]
// Kept clear of red, orange and brown (the parquet and the rug), and of very dark and very pale shades (dusk shadows, floor).
export const apronColours: StaffColour[] = [
  { id: 'butter', name: 'Butter', hex: 0xfff1a8 },
  { id: 'sunny', name: 'Sunny yellow', hex: 0xe8c21a },
  { id: 'lilac', name: 'Lilac', hex: 0xd9c7f5 },
  { id: 'ink', name: 'Ink black', hex: 0x17171c },
  { id: 'navy', name: 'Navy', hex: 0x1d2f6f },
  { id: 'berry', name: 'Berry', hex: 0x6b1f4e },
  { id: 'tangerine', name: 'Tangerine', hex: 0xf07a1a }
]

/** Business ids remain stable when each store's uniform is saved alongside its lot. */
export const firstStore = 'nails'
export const spaStore = 'spa'
export const perfumeStore = 'perfume'
/** The stores a save may hold a pair for. */
export const knownStores: readonly string[] = [firstStore, spaStore, perfumeStore]
export const isKnownStore = (store: unknown): store is string => typeof store === 'string' && knownStores.includes(store)
/** Coins for the uniform unlock, bought once at the Décor store and good in every store. */
export const uniformPrice = 150

/** The pair a store starts on, and where a repair falls back when a saved id is unknown. */
export const defaultUniform: UniformPair = { uniform: 'royal', apron: 'butter' }

const rgb = (hex: number) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]
const lab = (hex: number) => {
  const [r, g, b] = rgb(hex).map(v => {
    const c = v / 255
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4
  })
  const f = (t: number) => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116
  const x = f((r * .4124564 + g * .3575761 + b * .1804375) / .95047)
  const y = f(r * .2126729 + g * .7151522 + b * .072175)
  const z = f((r * .0193339 + g * .119192 + b * .9503041) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

/** Perceptual distance between two colours (CIE76 ΔE): about 2 is the smallest visible gap, 12 is plainly another colour. */
export function colourDistance(a: number, b: number) {
  const [l1, a1, b1] = lab(a), [l2, a2, b2] = lab(b)
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2)
}
/** CIE lightness, 0 (black) to 100 (white): how the colour reads in greyscale. */
export const lightness = (hex: number) => lab(hex)[0]

const reserved = [...guestClothes, ...wardrobeItems.filter(i => i.slot === 'top' || i.slot === 'bottoms').flatMap(i => i.colors)]
/** True when no guest, townsperson or owner wardrobe garment is close to this colour. */
export const isStaffColour = (hex: number) => reserved.every(other => colourDistance(hex, other) >= 12)

const find = (palette: StaffColour[], id: unknown) => typeof id === 'string' ? palette.find(c => c.id === id) : undefined
export const uniformColour = (id: unknown) => find(uniformColours, id)
export const apronColour = (id: unknown) => find(apronColours, id)

/**
 * An apron reads against its uniform only when the two differ clearly in colour and in greyscale, and the pair is neither
 * dark on dark nor pale on pale (live check: forest with black, sky with lilac, emerald with lime ran together).
 */
export function apronReadable(uniform: unknown, apron: unknown) {
  const u = uniformColour(uniform), a = apronColour(apron)
  if (!u || !a) return false
  const [lu, la] = [lightness(u.hex), lightness(a.hex)]
  return colourDistance(u.hex, a.hex) >= 40 && Math.abs(lu - la) >= 28 && Math.max(lu, la) >= 45 && Math.min(lu, la) <= 70
}

/** A store's saved pair as the colours the world draws; no pair (the unlock is not bought) keeps today's staff look. */
export function staffOutfit(pair: unknown): StaffOutfit | undefined {
  if (pair === undefined || pair === null) return undefined
  const fixed = repairUniform(pair)
  return { clothes: uniformColour(fixed.uniform)!.hex, apron: apronColour(fixed.apron)!.hex }
}

/** Any saved value to a valid pair: keep a valid half, fill the rest, and swap the apron when the two would not read together. */
export function repairUniform(raw: unknown): UniformPair {
  const value = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  const uniform = uniformColour(value.uniform)?.id ?? defaultUniform.uniform
  const apron = apronColour(value.apron)?.id
  if (apron && apronReadable(uniform, apron)) return { uniform, apron }
  const first = apronColours.find(a => apronReadable(uniform, a.id))
  return { uniform, apron: first?.id ?? defaultUniform.apron }
}
