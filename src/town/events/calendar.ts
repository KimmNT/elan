import { season } from '../../content/salon.ts'

export const looks = ['Christmas', 'Halloween', 'Rainy season', 'Tết 2027', 'Valentine’s Day', 'Birthday'] as const
export type TownLook = typeof looks[number]

/** UTC, like the salon. Special dates change only the outdoor display. */
export function townLook(now: number): TownLook {
  const date = new Date(now)
  const month = date.getUTCMonth() + 1
  const day = date.getUTCDate()
  if (date.getUTCFullYear() === 2027) {
    if (month === 1 && day === 21) return 'Birthday'
    if (month === 2 && day <= 13) return 'Tết 2027'
  }
  if (month === 2 && day === 14) return 'Valentine’s Day'
  return season(now)
}
