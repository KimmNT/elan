import type { Blend, PerfumeLesson } from '../content/perfume.ts'
import { layers, type Layer } from './blend-bench.ts'

type Note = Blend[Layer]
type Preview = {
  notes: Partial<Record<Layer, Note>>
  drops: Readonly<Blend['drops']>
  bottle?: Blend['bottle']
  ribbon?: Blend['ribbon']
  stage: PerfumeLesson
  wrapped: boolean
  /** Optional ordered-mix color and fill; legacy previews retain their existing scale. */
  mixColor?: string
  fillFraction?: number
  /** The workbench supplies its own shelf and table around the bottle. */
  transparentScene?: boolean
}

const pigments: Record<Note, readonly [number, number, number]> = {
  bergamot: [217, 174, 62],
  pear: [152, 172, 79],
  rose: [197, 105, 118],
  jasmine: [224, 199, 140],
  cedar: [159, 93, 52],
  vanilla: [223, 163, 83],
}

function essenceColor({ drops, notes }: Preview) {
  const colors = layers.flatMap((layer, index) => {
    const note = notes[layer]
    return note && drops[index] ? [{ pigment: pigments[note], weight: drops[index] }] : []
  })
  const total = colors.reduce((sum, { weight }) => sum + weight, 0)
  if (!total) return '#d4ab60'
  const channels = [0, 1, 2].map(channel =>
    Math.round(colors.reduce((sum, { pigment, weight }) => sum + pigment[channel] * weight, 0) / total))
  return `rgb(${channels.join(',')})`
}

export function perfumeIllustration(id: string, preview: Preview) {
  const { bottle, ribbon, wrapped, drops, stage } = preview
  const square = bottle === 'square'
  const glass = square
    ? 'M112 57h76v19l17 11q9 6 9 17v84q0 12-12 12H98q-12 0-12-12v-84q0-11 9-17l17-11z'
    : 'M132 57h36v18c0 13 8 20 27 33 17 12 29 26 29 48 0 29-19 44-42 44h-64c-23 0-42-15-42-44 0-22 12-36 29-48 19-13 27-20 27-33z'
  const total = drops.reduce((sum, count) => sum + count, 0)
  const fill = preview.fillFraction === undefined ? 194 - total * 8.4 : 194 - 100 * Math.max(0, Math.min(1, preview.fillFraction))
  const silk = ribbon === 'sage' ? '#66836a' : '#b98235'
  const silkLight = ribbon === 'sage' ? '#a9bb8a' : '#e2b968'
  const color = preview.mixColor ?? essenceColor(preview)

  return `<svg viewBox="0 0 300 230" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="${id}-wash" cx=".52" cy=".45" r=".68">
        <stop stop-color="#fff7de"/><stop offset="1" stop-color="#dfd9bd"/>
      </radialGradient>
      <linearGradient id="${id}-glass" x2="1" y2=".7">
        <stop stop-color="#fffdf2" stop-opacity=".89"/>
        <stop offset=".31" stop-color="#fffdf2" stop-opacity=".3"/>
        <stop offset=".77" stop-color="#fdf7da" stop-opacity=".14"/>
        <stop offset="1" stop-color="#ad895d" stop-opacity=".43"/>
      </linearGradient>
      <linearGradient id="${id}-liquid" x1=".2" x2=".72" y1="0" y2="1">
        <stop stop-color="${color}" stop-opacity=".44"/><stop offset="1" stop-color="${color}"/>
      </linearGradient>
      <linearGradient id="${id}-brass">
        <stop stop-color="#846039"/><stop offset=".34" stop-color="#f4d28e"/>
        <stop offset=".63" stop-color="#b78142"/><stop offset="1" stop-color="#795632"/>
      </linearGradient>
      <clipPath id="${id}-vessel"><path d="${glass}"/></clipPath>
    </defs>
    ${preview.transparentScene ? '' : `<rect width="300" height="230" rx="14" fill="url(#${id}-wash)"/>
    <path d="M16 202H283M16 205H283" stroke="#a39269" stroke-opacity=".48" stroke-width=".7"/>
    <path d="M54 193c6-27 5-50-7-70m8 53c-8-8-16-12-21-24 13 4 18 11 21 24m-3-15c9-8 13-17 13-25-8 5-13 15-13 25m-4-15c-10-8-16-9-19-19 10 4 16 8 19 19m-2-17c3-11-1-20-6-26-2 13 1 19 6 26" fill="#a6a27b" fill-opacity=".58" stroke="#6e7653" stroke-width="1"/>
    <path d="M244 176c7-19 13-36 28-48m-17 31c7 1 16-3 22-12-11 2-17 6-22 12m5-9c-3-8-3-14 0-20 3 7 4 14 0 20" fill="#b5ab7d" fill-opacity=".62" stroke="#868056" stroke-width="1"/>`}
    <ellipse cx="152" cy="202" rx="98" ry="9" fill="#65513a" opacity=".13"/>
    ${wrapped ? `<g class="blend-gift">
      <path d="M173 100l18-14h65l15 18v91h-98z" fill="#b2b89a" stroke="#64725b" stroke-width="1.4"/>
      <path d="M173 100h98v13h-98z" fill="#d9dabb" stroke="#788064"/>
      <path d="M242 86h12v109h-12zM173 128h98v10h-98z" fill="${silkLight}" stroke="${silk}" stroke-width="1"/>
      <path d="M249 106c-21 0-27-17-14-16 6 1 11 8 14 16 4-13 14-19 22-13 6 6-4 13-22 13z" fill="${silkLight}" stroke="${silk}"/>
    </g>` : ''}
    ${stage === 'drops' ? `<g transform="rotate(28 233 72)">
      <path d="M226 38h14v51l-6 14-2 10-2-10-4-14z" fill="#fff9e4" fill-opacity=".6" stroke="#817250" stroke-width="1.2"/>
      <path d="M231 60h4v35l-3 9z" fill="${color}" opacity=".75"/>
      <rect x="221" y="20" width="24" height="25" rx="7" fill="#53604a" stroke="#354331"/>
      <path d="M229 23v16m7-16v16" stroke="#a7a98b" opacity=".8"/>
      <path class="blend-droplet" d="M232 119c3 5 6 9 6 13a6 6 0 01-12 0c0-4 3-8 6-13z" fill="${color}" stroke="#8b6c4e"/>
    </g>` : ''}
    <path d="${glass}" fill="#faf4d9" stroke="#98866a" stroke-width="2"/>
    ${total || preview.fillFraction ? `<g clip-path="url(#${id}-vessel)">
      <path d="M64 ${fill}q43-7 86 0t86 0v79H64z" fill="url(#${id}-liquid)"/>
      <path d="M64 ${fill}q43-7 86 0t86 0" fill="none" stroke="${color}" stroke-width="1.4"/>
      <circle cx="191" cy="${fill + 10}" r="2.5" fill="#fff4d2" opacity=".56"/>
      <circle cx="199" cy="${fill + 18}" r="1.5" fill="#fff4d2" opacity=".51"/>
    </g>` : ''}
    <path d="${glass}" fill="url(#${id}-glass)" stroke="#8e7d60" stroke-width="1.6"/>
    <path d="${square ? 'M101 103v77q0 8 8 8h81M202 104v72' : 'M112 113c-29 18-34 57-6 69M193 122c15 13 20 30 14 45M118 190h63'}" fill="none" stroke="#fffbed" stroke-width="3" stroke-linecap="round" opacity=".82"/>
    <rect x="116" y="127" width="68" height="42" rx="4" fill="#f7efd5" stroke="#b1976d"/>
    <rect x="120" y="131" width="60" height="34" rx="2" fill="none" stroke="#cbb58b" stroke-width=".6"/>
    <path d="M150 157v-17m0 13c-8-1-10-5-10-10 6 0 10 5 10 10zm0-3c7-1 9-5 9-9-5 0-9 4-9 9z" fill="#89936c" stroke="#6b7655" stroke-width=".8"/>
    <rect x="${square ? 113 : 128}" y="38" width="${square ? 74 : 44}" height="24" rx="4" fill="url(#${id}-brass)" stroke="#886535" stroke-width="1.3"/>
    <path d="M${square ? 119 : 133} 44h${square ? 62 : 34}" stroke="#f9db9b" stroke-width="1.5" opacity=".8"/>
    ${ribbon ? `<g stroke="${silk}" stroke-width="1.6" stroke-linejoin="round">
      <path d="M119 69c14 4 44 5 63 0v9c-19 5-49 4-63 0z" fill="${silkLight}"/>
      <path d="M152 75c-7-14-19-17-24-11-5 7 11 14 24 11zm0 0c3-11 16-18 22-12 7 7-7 14-22 12zm1 0c-4 13-12 18-15 24l-5-7c8-6 12-11 15-18zm3 0c5 11 13 16 22 21l-7 4c-9-6-15-14-19-23z" fill="${silkLight}"/>
      <circle cx="152" cy="75" r="4" fill="${silk}"/>
    </g>` : ''}
  </svg>`
}
