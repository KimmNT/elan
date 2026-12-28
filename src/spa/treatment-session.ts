export const areas = ['Shoulders', 'Back area', 'Legs'] as const
export const pressures = ['Gentle', 'Medium', 'Firm'] as const
const strokes = ['Glide', 'Circle', 'Press'] as const

type Area = typeof areas[number]
type Pressure = typeof pressures[number]
export type Stroke = typeof strokes[number]

/** The saved appointment number keeps the request stable through a cancel or reload. */
export function createTreatment(guestId = 1) {
  const n = guestId - 1
  const first = n % strokes.length
  const request = {
    area: areas[n % areas.length],
    pressure: pressures[(n + Math.floor(n / areas.length)) % pressures.length],
    strokes: [...strokes.slice(first), ...strokes.slice(0, first)],
  }
  let area: Area | undefined
  let pressure: Pressure | undefined
  const scores: number[] = []
  let finished = false

  const configured = () => area !== undefined && pressure !== undefined
  const ready = () => scores.length === strokes.length && !finished

  return {
    request,
    get nextStroke(): Stroke | undefined { return request.strokes[scores.length] },
    get completed() { return scores.length },
    get configured() { return configured() },
    get ready() { return ready() },
    chooseArea(value: Area) { if (!scores.length) area = value },
    choosePressure(value: Pressure) { if (!scores.length) pressure = value },
    recordStroke(score: number) {
      if (configured() && scores.length < strokes.length && Number.isFinite(score) && score >= 0 && score <= 100) scores.push(score)
    },
    finish() {
      if (!ready()) return undefined
      finished = true
      const technique = scores.reduce((sum, score) => sum + score, 0) / strokes.length
      return Math.round(technique * .4 + (area === request.area ? 30 : 0) + (pressure === request.pressure ? 30 : 0))
    },
  }
}
