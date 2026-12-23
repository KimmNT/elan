import type { FoodPlace } from './food.ts'
import type { Shopkeeper } from './shopkeepers.ts'

/**
 * Phase 4: who runs the restaurant and the café, and Lily's scene at her café table. Text stays English here and is
 * translated where it is shown. Kept apart from the three stores' shopkeepers, which sell from a catalog.
 */
export const foodHosts: Record<FoodPlace, Shopkeeper> = {
  restaurant: {
    name: 'Henry',
    greeting: 'Table for one? Sit anywhere, or take something with you.',
    news: [
      'The noodle soup is my grandmother’s recipe. I only changed the noodles.',
      'We start the rice at dawn. By noon the whole street smells of it.',
    ],
    town: [
      'Salon owners eat standing up. Take a sandwich for later, at least.',
      'The bakery that stood across the river closed before I opened. People still ask for it.',
      'Arthur from the décor store eats here every Thursday. Same table, same soup.',
    ],
  },
  cafe: {
    name: 'June',
    greeting: 'Hi there! Something cold, or something warm?',
    news: [
      'The smoothie this week is mango and lime. It sells out by three.',
      'I roast the coffee myself on Mondays. Come in early for the first cup.',
    ],
    town: [
      'Lily has a table by the window. She is here most mornings.',
      'Margot from the nail supply takes her tea with two sugars and pretends she does not.',
      'Busy hands get thirsty. Keep a drink in your bag.',
    ],
  },
}

/** Lily at her café table: the scene the map card used to show, with her two replies. */
export const lilyScene = {
  name: 'Lily',
  line: '“My sister’s coming home tomorrow. Could you squeeze us both in before opening?”',
  replies: [
    ['I’ll open early.', '“You’d do that for us? I’ll bring the coffee.”'],
    ['How about noon?', '“Her train leaves at one. Let me check if she can stay a little longer.”'],
  ] as [string, string][],
}

/** Lily is also a salon guest. While she is one of the salon's current guests, her café seat is empty. */
export const lilyInSalon = (guests: { name: string }[]) => guests.some(guest => guest.name === lilyScene.name)
