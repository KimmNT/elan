import type { Blend, Formula, PerfumeLesson } from '../content/perfume.ts'

export const layers = ['top', 'heart', 'base'] as const
export type Layer = typeof layers[number]

export function createBlendBench(formula?: Formula) {
  let stage: PerfumeLesson = formula ? 'packaging' : 'notes'
  const notes: Partial<Pick<Blend, Layer>> = formula ? { top: formula.top, heart: formula.heart, base: formula.base } : {}
  const drops: Blend['drops'] = formula ? [...formula.drops] : [0, 0, 0]
  let bottle: Blend['bottle'] | undefined
  let ribbon: Blend['ribbon'] | undefined
  let wrapped = false
  let finished = false

  function chooseNote<K extends Layer>(layer: K, value: Blend[K]) {
    if (stage !== 'notes' || notes[layer] === value) return
    notes[layer] = value
    drops[layers.indexOf(layer)] = 0
  }

  function adjustDrop(layer: Layer, change: number) {
    const index = layers.indexOf(layer)
    const count = drops[index] + change
    if (stage !== 'drops' || count < 0 || count > 4) return false
    drops[index] = count
    return true
  }

  function canContinue() {
    if (stage === 'notes') return layers.every(layer => notes[layer] !== undefined)
    return stage === 'drops' && drops.every(count => count >= 1)
  }

  return {
    get stage() { return stage },
    get canContinue() { return canContinue() },
    get notes() { return { ...notes } },
    get drops(): Readonly<Blend['drops']> { return [...drops] },
    get packaging() { return { bottle, ribbon, wrapped } },
    chooseNote,
    addDrop(layer: Layer) { return adjustDrop(layer, 1) },
    removeDrop(layer: Layer) { return adjustDrop(layer, -1) },
    next() {
      if (!canContinue()) return false
      stage = stage === 'notes' ? 'drops' : 'packaging'
      return true
    },
    back() {
      if (formula || finished || stage === 'notes') return false
      wrapped = false
      stage = stage === 'packaging' ? 'drops' : 'notes'
      return true
    },
    chooseBottle(value: Blend['bottle']) {
      if (stage !== 'packaging' || finished || value === bottle) return
      bottle = value
      wrapped = false
    },
    chooseRibbon(value: Blend['ribbon']) {
      if (stage !== 'packaging' || finished || value === ribbon) return
      ribbon = value
      wrapped = false
    },
    wrap() {
      if (stage !== 'packaging' || wrapped || finished || !bottle || !ribbon) return false
      wrapped = true
      return true
    },
    finish(): Blend | undefined {
      const { top, heart, base } = notes
      if (stage !== 'packaging' || finished || !wrapped || !top || !heart || !base || !bottle || !ribbon) return
      finished = true
      return { top, heart, base, drops: [...drops], bottle, ribbon }
    },
  }
}
