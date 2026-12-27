import type { FoodPlace } from './food.ts'
import type { Shopkeeper } from './shopkeepers.ts'

/**
 * The restaurant and café hosts, plus a greeting from Lily at her table. Text stays English here and is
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

export const lily = {
  name: 'Lily',
  greeting: 'I love how my rose pink nails look in the sunlight by this window.',
}

/** Lily is also a salon guest. While she is one of the salon's current guests, her café seat is empty. */
export const lilyInSalon = (guests: { name: string }[]) => guests.some(guest => guest.name === lily.name)
