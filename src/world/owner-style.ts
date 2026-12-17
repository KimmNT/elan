import { wardrobeItems } from '../content/wardrobe.ts'

/** A wardrobe item's colour: the first swatch is the main material, later ones are trim and details. */
export function wardrobeColor(id: string, fallback: number, index = 0) {
  const colors = wardrobeItems.find(item => item.id === id)?.colors
  return colors?.[index] ?? fallback
}
