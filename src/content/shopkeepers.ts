import type { Store } from '../ui/shop.ts'
import { trending } from './salon.ts'
import { recipes } from './recipes.ts'

/**
 * Who runs each town store and what they say. Text stays English here and is translated where it is shown.
 * "Ask about the town" is the slot the story fills later; for now each shopkeeper has a few lines of town talk.
 */
export type Shopkeeper = {
  name: string
  greeting: string
  /** Lines for "What's new?"; the Nail supply adds this week's trending style first. */
  news: string[]
  town: string[]
}

export const shopkeepers: Record<Store, Shopkeeper> = {
  supply: {
    name: 'Margot',
    greeting: 'Welcome in! Fresh shades came in this morning.',
    news: [
      'The jelly tints sold out twice this month. I kept a few back for you.',
      'A new charm supplier sent pearls. Guests love a little shine.',
    ],
    town: [
      'Lily at the café never misses a manicure. Ask her about her sister.',
      'The shop beside yours has been dark for weeks. Nobody knows where the owner went.',
      'City Hall is talking about new lanterns along the river.',
    ],
  },
  fashion: {
    name: 'Celeste',
    greeting: 'Oh, you have an eye. Have a look around.',
    news: [
      'Linen is back. Light colours, loose cuts, nothing that wrinkles at work.',
      'I hung the new shoes by the mirror. Try a pair on.',
      'Gold earrings are selling faster than I can order them.',
    ],
    town: [
      'Everyone on this street dresses for the riverside at dusk.',
      'The library keeps photographs of every shop that stood here. Mine was a bakery.',
      'A salon owner should look the part. Your guests notice.',
    ],
  },
  decor: {
    name: 'Arthur',
    greeting: 'Mind the vases. Everything here is one of a kind.',
    news: [
      'A brass lamp came in from an old hotel. It hums a little.',
      'The ferns this week are the healthiest I have had all year.',
      'People are buying rugs for the colour, not the floor.',
    ],
    town: [
      'I have kept this store for thirty years. The street has changed, the river has not.',
      'The empty shop at the east end? Do not ask me about that one.',
      'Good furniture outlives its owners. Remember that.',
    ],
  },
}

/** The style names trending this week, in English, for the Nail supply's news. */
export function trendingStyles(trend: string) {
  return (trending[trend] ?? []).map(id => recipes.find(r => r.id === id)?.name ?? id)
}
