import type { Paper, Decoration, Ingredient } from '../content/perfume.ts'

/** Decorative surfaces and previews for the perfume workbench. Text and controls live in the UI. */
export type WrapPaper = Paper
export type WrapDecoration = Decoration
const assets = `${import.meta.env?.BASE_URL ?? './'}assets/`

/** A scalable backdrop. Ingredient buttons and the main bottle remain separate interactive elements. */
export function tabletopIllustration(id: string, _mode: 'mix' | 'wrap' = 'mix') {
  // Both modes use the two shelf rows, leaving UI controls and bottle art independently interactive.
  return `<svg id="${id}" viewBox="0 0 1672 941" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><image href="${assets}perfume-tabletop.webp" width="1672" height="941"/></svg>`
}

const ingredientIndex: Record<Ingredient, number> = { bergamot: 0, pear: 1, rose: 2, jasmine: 3, cedar: 4, vanilla: 5 }
const paperIndex: Record<Paper, number> = { ivory: 0, blush: 1, sage: 2, kraft: 3 }
const decorationIndex: Record<Decoration, number> = { bow: 0, flower: 1, seal: 2, tag: 3 }
// The bow is wider than its neighbours; crop each object at a transparent gap.
const decorationCrops: readonly [number, number][] = [[0, 600], [600, 500], [1100, 520], [1620, 552]]

function choiceArt(id: string, file: string, index: number) {
  return `<svg id="${id}" viewBox="${index * 543} 0 543 724" preserveAspectRatio="xMidYMid meet" style="overflow:hidden" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><image href="${assets}${file}" width="2172" height="724"/></svg>`
}

/** Tactile paper and decoration objects for separate accessible choice controls. */
export const tabletopPaper = (paper: Paper, id: string) => choiceArt(id, 'perfume-papers.webp', paperIndex[paper])
export function tabletopDecoration(decoration: Decoration, id: string) {
  const [left, width] = decorationCrops[decorationIndex[decoration]]
  return `<svg id="${id}" viewBox="0 0 543 724" preserveAspectRatio="xMidYMid meet" style="overflow:hidden" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><svg x="0" y="0" width="543" height="724" viewBox="${left} 0 ${width} 724" preserveAspectRatio="xMidYMid meet" style="overflow:hidden"><defs><clipPath id="${id}-crop"><rect x="${left}" y="0" width="${width}" height="724"/></clipPath></defs><image href="${assets}perfume-decorations.webp" width="2172" height="724" clip-path="url(#${id}-crop)"/></svg></svg>`
}

/** One isolated bottle from the transparent six-ingredient sprite sheet. */
export function tabletopIngredient(note: Ingredient, id: string) {
  return `<svg id="${id}" viewBox="${ingredientIndex[note] * 362} 0 362 724" preserveAspectRatio="xMidYMid meet" style="overflow:hidden" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><image href="${assets}perfume-ingredients.webp" width="2172" height="724"/></svg>`
}

/** Preview a fillable glass bottle. Paper folds around the bottle itself and never becomes a box. */
export function tabletopBottle(id: string, options: {
  fillFraction?: number; mixColor?: string; paper?: WrapPaper; decoration?: WrapDecoration; open?: boolean
} = {}) {
  const fraction = Math.max(0, Math.min(1, options.fillFraction ?? 0))
  const color = options.mixColor ?? '#d8ac6b'
  const paper = options.paper
  const decoration = options.decoration
  const wrap = paper ? `<g clip-path="url(#${id}-wrap-clip)"><svg x="33.75" y="0" width="232.5" height="310" viewBox="${paperIndex[paper] * 543} 0 543 724" preserveAspectRatio="xMidYMid meet" style="overflow:hidden"><image href="${assets}perfume-wrapped.webp" width="2172" height="724"/></svg></g>` : ''
  const ornament = decoration ? `<g clip-path="url(#${id}-ornament-clip)"><svg x="116.25" y="181" width="67.5" height="90" viewBox="0 0 543 724" preserveAspectRatio="xMidYMid meet" style="overflow:hidden">${tabletopDecoration(decoration, `${id}-selected-decoration`)}</svg></g>` : ''
  return `<svg viewBox="0 0 300 340" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="${id}-liquid" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".18"/><stop offset="1" stop-color="${color}" stop-opacity=".55"/></linearGradient>
      <clipPath id="${id}-inside"><path d="M126 72h48v23c0 17 11 26 31 41 22 17 36 37 36 68 0 41-27 68-64 68h-54c-37 0-64-27-64-68 0-31 14-51 36-68 20-15 31-24 31-41z"/></clipPath>
      <clipPath id="${id}-wrap-clip"><rect x="33.75" y="0" width="232.5" height="310"/></clipPath>
      <clipPath id="${id}-ornament-clip"><rect x="116.25" y="181" width="67.5" height="90"/></clipPath>
    </defs>
    <ellipse cx="150" cy="292" rx="103" ry="12" fill="#55442f" opacity=".16"/>
    <image href="${assets}${options.open ? 'perfume-bottle-open.webp' : 'perfume-bottle.webp'}" x="0" y="0" width="300" height="300" preserveAspectRatio="xMidYMid meet"/>
    ${fraction > 0 ? `<g clip-path="url(#${id}-inside)"><path d="M55 ${270-145*fraction}q48-7 95 0t95 0v170H55z" fill="url(#${id}-liquid)"/><path d="M55 ${270-145*fraction}q48-7 95 0t95 0" fill="none" stroke="${color}" stroke-width="2"/></g>` : ''}
    ${fraction > 0 ? `<path d="M89 174c-11 25-10 46 0 62M210 163q15 25 8 48" fill="none" stroke="#fffdf1" stroke-width="4" stroke-linecap="round" opacity=".42"/>` : ''}
    ${wrap}${ornament}
  </svg>`
}
