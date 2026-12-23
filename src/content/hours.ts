/**
 * Opening hours in town, in minutes after midnight on the salon clock: [opens, closes). `null` is always open.
 * The stores keep the salon's own hours; the restaurant and café serve breakfast before work and supper after it.
 */
export type HoursPlace = 'supply' | 'fashion' | 'decor' | 'restaurant' | 'cafe' | 'home'

export const hours: Record<HoursPlace, [number, number] | null> = {
  supply: [540, 1020],
  fashion: [540, 1020],
  decor: [540, 1020],
  restaurant: [420, 1320],
  cafe: [420, 1320],
  home: null,
}

export function isOpen(place: HoursPlace, minutes: number) {
  const range = hours[place]
  return !range || (minutes >= range[0] && minutes < range[1])
}

/** When a place opens, for "Closed · opens at {time}"; `null` for a place that never closes. */
export function opensAt(place: HoursPlace) {
  return hours[place]?.[0] ?? null
}
