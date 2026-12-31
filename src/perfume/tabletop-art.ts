import type { Decoration, Ingredient, Paper } from '../content/perfume.ts'

// The workbench owns the setting; these independent objects are decorative inside real buttons.
export { tabletopIllustration } from './tabletop-scene.ts'
export type WrapPaper = Paper
export type WrapDecoration = Decoration

const ingredients: Record<Ingredient, { glass: string; light: string; dark: string; motif: string }> = {
  bergamot: { glass:'#c9a84b', light:'#f3dd90', dark:'#81682e', motif:'<circle cx="60" cy="121" r="12" fill="#d8b748" stroke="#8c7839"/><path d="M60 109v24m-10-18 20 12m0-12-20 12" stroke="#fff1b6" stroke-width="1.4"/><path d="M60 109q3-9 12-9-2 8-12 9" fill="#758b5d"/>' },
  pear: { glass:'#94a96b', light:'#d9e2af', dark:'#617347', motif:'<path d="M60 110c-7 0-5 6-9 10-7 10-1 18 9 18s16-8 9-18c-4-4-2-10-9-10z" fill="#aebc70" stroke="#71834f"/><path d="M60 110q0-7 6-8" fill="none" stroke="#745941" stroke-width="2"/><path d="M62 107q7-6 12-2-4 6-12 2" fill="#6f8a5c"/>' },
  rose: { glass:'#b97781', light:'#e8bbc0', dark:'#84525d', motif:'<path d="M60 140v-18m0 13q-8-1-11-7 8 0 11 7m0-4q8-1 10-7-7 0-10 7" fill="#8b9f76" stroke="#687d5b"/><circle cx="60" cy="117" r="10" fill="#c77c87"/><path d="M54 118q0-8 7-8 7 1 4 8-3 5-8 1 0-4 4-4" fill="none" stroke="#8f5262" stroke-width="1.5"/>' },
  jasmine: { glass:'#cfbf8a', light:'#f2e9ca', dark:'#948358', motif:'<path d="M60 140v-18m0 13q-8-1-11-7 8 0 11 7m0-4q8-1 10-7-7 0-10 7" fill="#8b9f76" stroke="#687d5b"/><g fill="#fff8e7" stroke="#c8b995"><ellipse cx="60" cy="111" rx="4" ry="8"/><ellipse cx="60" cy="125" rx="4" ry="8"/><ellipse cx="53" cy="118" rx="8" ry="4"/><ellipse cx="67" cy="118" rx="8" ry="4"/></g><circle cx="60" cy="118" r="3" fill="#d6ae5c"/>' },
  cedar: { glass:'#aa7555', light:'#dfb69b', dark:'#734c39', motif:'<path d="M60 139v-30m0 26-10-6m10 0 10-7m-10 1-8-6m8 1 8-6" fill="none" stroke="#756346" stroke-width="2"/><path d="M50 129q-5-2-5-7 6 1 8 7m14-7q2-6 8-5 0 6-8 8m-16-8q-4-3-3-8 6 1 7 8m12-5q2-6 8-6-1 6-8 8" fill="#748c62"/>' },
  vanilla: { glass:'#d0a36a', light:'#f0d8ac', dark:'#91704b', motif:'<path d="M54 139q1-15 10-28m-5 29q4-15 12-24" fill="none" stroke="#79553c" stroke-width="3" stroke-linecap="round"/><path d="M54 114q-7-4-7-9 8 0 12 6 4-7 11-6 0 6-7 9 7 3 5 8-6 0-9-5-4 6-10 4-1-5 5-7z" fill="#fff1d5" stroke="#c5ae83"/><circle cx="59" cy="113" r="3" fill="#d0a455"/>' },
}

const papers: Record<Paper, { face: string; light: string; shade: string }> = {
  ivory: { face:'#e6d5b7', light:'#f8ecd6', shade:'#bda585' },
  blush: { face:'#d8b0a9', light:'#f1d2ca', shade:'#ad817b' },
  sage: { face:'#b3c1a1', light:'#d9e0c8', shade:'#7f9176' },
  kraft: { face:'#bc926a', light:'#dfbd92', shade:'#906946' },
}

const svg = (viewBox: string, content: string) =>
  `<svg viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style="overflow:hidden">${content}</svg>`

/** A dimensional, distinctly colored bottle for each scent. */
export function tabletopIngredient(note: Ingredient, id: string) {
  const c = ingredients[note]
  return svg('10 22 100 166', `<defs>
    <linearGradient id="${id}-glass"><stop stop-color="${c.light}"/><stop offset=".38" stop-color="${c.glass}"/><stop offset="1" stop-color="${c.dark}"/></linearGradient>
    <linearGradient id="${id}-gold"><stop stop-color="#906633"/><stop offset=".4" stop-color="#f2d28b"/><stop offset="1" stop-color="#aa7b42"/></linearGradient>
  </defs>
  <ellipse cx="60" cy="178" rx="43" ry="7" fill="#493629" opacity=".22"/>
  <path d="M31 70 40 59h40l10 11 7 9v78l-8 12H32l-9-12V79z" fill="${c.dark}" stroke="#655445" stroke-width="2"/>
  <path d="M31 70 40 59h40l10 11-8 9H39z" fill="${c.light}" stroke="#8d7a60" stroke-width="1.6"/>
  <path d="M31 70 39 79v76l-7 14-9-12V79z" fill="${c.dark}" opacity=".72"/>
  <path d="M39 79h43v76l7 14H32l7-14z" fill="url(#${id}-glass)" stroke="#8f7b65" stroke-width="1.5"/>
  <path d="M82 79l8-9 7 9v78l-8 12-7-14z" fill="${c.dark}" opacity=".75"/>
  <path d="M42 84h7v66h-7zM53 83h3v69h-3z" fill="#fff9e9" opacity=".38"/>
  <path d="M40 156h42l5 9H35z" fill="#fff4d8" opacity=".42"/>
  <rect x="43" y="99" width="35" height="47" rx="3" fill="#f6e9cd" stroke="#bca987"/><rect x="46" y="102" width="29" height="41" rx="1" fill="none" stroke="#d6c5a7" stroke-width=".7"/>${c.motif}
  <path d="M40 58h40v14H40z" fill="url(#${id}-gold)" stroke="#86633a" stroke-width="1.5"/><path d="M43 61h34" stroke="#fff0c3" opacity=".75"/>
  <path d="M45 58V43q0-14 15-14t15 14v15z" fill="#4f5d4d" stroke="#354335" stroke-width="1.5"/><path d="M50 43v10m20-10v10" stroke="#93a18a" stroke-width="2" opacity=".7"/>`)
}

/** A rolled sheet and loose folded corner, with matching shaded paper. */
export function tabletopPaper(paper: Paper, id: string) {
  const c = papers[paper]
  return svg('0 0 120 160', `<defs><linearGradient id="${id}-paper" x2="1" y2="1"><stop stop-color="${c.light}"/><stop offset=".6" stop-color="${c.face}"/><stop offset="1" stop-color="${c.shade}"/></linearGradient></defs>
  <ellipse cx="59" cy="142" rx="46" ry="7" fill="#493629" opacity=".2"/>
  <path d="M24 111 42 42q3-12 14-15l35 5 9 84-38 20z" fill="${c.shade}" stroke="#8d795f" stroke-width="2"/>
  <path d="M27 109 44 44q3-11 14-13l31 4-18 72q-4 14-16 20z" fill="url(#${id}-paper)" stroke="#a38d72" stroke-width="1.5"/>
  <path d="M70 108 89 35l8 81-36 19z" fill="${c.face}"/><path d="M61 135q14-20 36-19l-13 16z" fill="${c.light}" stroke="#aa9277"/>
  <ellipse cx="46" cy="118" rx="21" ry="14" transform="rotate(-22 46 118)" fill="${c.shade}" stroke="#866f55" stroke-width="1.5"/>
  <ellipse cx="46" cy="118" rx="15" ry="9" transform="rotate(-22 46 118)" fill="${c.light}"/><ellipse cx="46" cy="118" rx="9" ry="5" transform="rotate(-22 46 118)" fill="#977a5d"/>
  <path d="M42 55q17-5 30 0M38 72q17-5 30 0M34 90q17-5 30 0" stroke="#fff9e8" stroke-opacity=".28" fill="none"/>`)
}

function ornament(decoration: Decoration) {
  const art: Record<Decoration,string> = {
    bow:'<path d="M60 83C47 61 23 56 20 70c-3 13 19 19 40 13zm0 0c13-22 37-27 40-13 3 13-19 19-40 13z" fill="#c79089" stroke="#8c615b" stroke-width="2"/><path d="M55 87 38 118l-6-11-10 3 25-30zm10 0 17 31 6-11 10 3-25-30z" fill="#d8a8a0" stroke="#926b62" stroke-width="2"/><circle cx="60" cy="83" r="7" fill="#aa7670"/>',
    flower:'<path d="M60 116V83m0 27q-15-1-20-13 14 1 20 13m0-7q14-1 18-13-12 1-18 13" fill="#899d76" stroke="#647a5d" stroke-width="2"/><g fill="#f5ead0" stroke="#b9aa88" stroke-width="1.5"><ellipse cx="60" cy="66" rx="8" ry="16"/><ellipse cx="60" cy="96" rx="8" ry="16"/><ellipse cx="45" cy="81" rx="16" ry="8"/><ellipse cx="75" cy="81" rx="16" ry="8"/></g><circle cx="60" cy="81" r="7" fill="#d8ad60"/>',
    seal:'<path d="M60 47l11 3 9 7 8 10 3 13-3 13-8 10-9 7-11 3-12-3-10-7-7-10-3-13 3-13 7-10 10-7z" fill="#aa6b62" stroke="#82514e" stroke-width="2"/><circle cx="60" cy="80" r="24" fill="#c48678" stroke="#e2ac94" stroke-width="2"/><path d="M60 95V66m0 21q-10-1-12-9 8 0 12 9m0-6q9-1 11-9-8 1-11 9" fill="none" stroke="#f0d0ae" stroke-width="2"/>',
    tag:'<path d="M59 51q-18-22-29-10-5 8 10 11l19-1q18-22 29-10 5 8-10 11z" fill="none" stroke="#a7865e" stroke-width="4"/><path d="M58 52 39 72v37l33 9 15-15V72L70 56z" fill="#f1e3c6" stroke="#a48b68" stroke-width="2"/><circle cx="64" cy="65" r="4" fill="#b79b74"/><path d="M49 86h26M49 93h19" stroke="#cdb999" stroke-width="2"/>',
  }
  return art[decoration]
}

/** Four physical decorations, also reused on the wrapped bottle. */
export function tabletopDecoration(decoration: Decoration, _id: string) {
  return svg('0 0 120 160', `<ellipse cx="60" cy="138" rx="43" ry="7" fill="#493629" opacity=".2"/><g transform="translate(0 20)">${ornament(decoration)}</g>`)
}

/** A large open or stoppered flacon. Saved pours control its visible liquid level and color. */
export function tabletopBottle(id: string, options: {
  fillFraction?: number; mixColor?: string; paper?: WrapPaper; decoration?: WrapDecoration; open?: boolean
} = {}) {
  const fraction = Number.isFinite(options.fillFraction) ? Math.max(0, Math.min(1, options.fillFraction!)) : 0
  const color = options.mixColor ?? '#c99b63'
  const fill = 275 - (fraction > 0 ? 14 + fraction * 136 : 0)
  const p = options.paper ? papers[options.paper] : undefined
  const paper = p ? `<g class="perfume-paper">
    <path d="M70 149 91 142l20 21q39 15 78 0l20-21 21 7q22 24 22 56 0 57-47 78H95q-47-21-47-78 0-32 22-56z" fill="url(#${id}-paper)" stroke="${p.shade}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M70 149l31 29q-23 41-17 98-36-23-36-71 0-32 22-56zm160 0-31 29q23 41 17 98 36-23 36-71 0-32-22-56z" fill="${p.shade}" opacity=".5"/>
    <path d="M70 149q32 42 80 43 48-1 80-43M101 178q49 19 98 0M93 263q57 14 114 0" fill="none" stroke="${p.shade}" stroke-width="2" opacity=".65"/>
    <path d="M73 160l30 24m124-24-30 24M100 200q-7 30-5 49m105-49q7 30 5 49" fill="none" stroke="${p.light}" stroke-width="3" opacity=".7"/>
  </g>` : ''
  const decoration = options.decoration ? `<g transform="translate(90 135) scale(1)">${ornament(options.decoration)}</g>` : ''
  return svg('0 0 300 340', `<defs>
    <linearGradient id="${id}-body"><stop stop-color="#b7b8a2"/><stop offset=".16" stop-color="#f7f1db"/><stop offset=".44" stop-color="#e6e3cc"/><stop offset=".76" stop-color="#faf4df"/><stop offset="1" stop-color="#a79879"/></linearGradient>
    <linearGradient id="${id}-liquid" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".72"/><stop offset="1" stop-color="${color}"/></linearGradient>
    <linearGradient id="${id}-gold"><stop stop-color="#805b36"/><stop offset=".35" stop-color="#f7d99b"/><stop offset=".68" stop-color="#c59453"/><stop offset="1" stop-color="#805b36"/></linearGradient>
    ${p ? `<linearGradient id="${id}-paper" x2="1" y2="1"><stop stop-color="${p.light}"/><stop offset=".55" stop-color="${p.face}"/><stop offset="1" stop-color="${p.shade}"/></linearGradient>` : ''}
    <clipPath id="${id}-inside"><path d="M118 98h64q4 18 29 35 35 25 35 68 0 54-42 74H96q-42-20-42-74 0-43 35-68 25-17 29-35z"/></clipPath>
  </defs>
  <ellipse cx="150" cy="284" rx="108" ry="14" fill="#493629" opacity=".22"/>
  <path d="M115 65h70l-6 35q6 17 30 33 43 28 43 72 0 57-47 78H95q-47-21-47-78 0-44 43-72 24-16 30-33z" fill="#a99d82" stroke="#766955" stroke-width="2.5"/>
  <path d="M121 72h58l-5 29q4 21 31 39 36 24 36 65 0 48-39 66H98q-39-18-39-66 0-41 36-65 27-18 31-39z" fill="url(#${id}-body)" stroke="#e9ddc3" stroke-width="2"/>
  ${fraction > 0 ? `<g clip-path="url(#${id}-inside)"><path d="M50 ${fill}q50-8 100 0t100 0v170H50z" fill="url(#${id}-liquid)"/><path d="M50 ${fill}q50-8 100 0t100 0" fill="none" stroke="${color}" stroke-width="3"/><ellipse cx="194" cy="${fill + 20}" rx="3" ry="4" fill="#fff6d9" opacity=".45"/></g>` : ''}
  <path d="M113 104q-11 21-33 35-28 18-29 61M73 180q-7 34 7 54M216 156q19 24 18 50M102 269h96" fill="none" stroke="#fffbee" stroke-width="5" stroke-linecap="round" opacity=".58"/>
  <path d="M116 63h68l-4 15h-60z" fill="#e9e1ca" stroke="#938570" stroke-width="2"/><ellipse cx="150" cy="63" rx="34" ry="8" fill="#c2b69c" stroke="#776b59" stroke-width="2"/><ellipse cx="150" cy="62" rx="24" ry="4" fill="#695e4d"/>
  ${options.open ? '' : `<path d="M119 43h62v23h-62z" fill="url(#${id}-gold)" stroke="#896742" stroke-width="2"/><path d="M125 48h50" stroke="#fff0c4" stroke-width="2" opacity=".8"/>`}
  ${paper}${decoration}`)
}
