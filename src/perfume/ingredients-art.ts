import type { Blend } from '../content/perfume.ts'

export type Ingredient = Blend['top'] | Blend['heart'] | Blend['base']

// Each botanical is a small original illustration, not a label or a language-dependent asset.
const ingredients: Record<Ingredient, { liquid: string; dark: string; motif: string }> = {
  bergamot: { liquid: '#dcad48', dark: '#94702c', motif: '<circle cx="48" cy="94" r="12" fill="#e5bd4f" stroke="#8b7937"/><path d="M48 83v22m-10-16 20 10m0-10-20 10" stroke="#fff0b3" stroke-width="1"/><path d="M49 81q8-10 14-7-3 8-14 7" fill="#768b5b"/>' },
  pear: { liquid: '#a8b46e', dark: '#718044', motif: '<path d="M48 82c-7 0-5 7-9 11-8 11 0 18 9 18s17-7 9-18c-4-4-2-11-9-11z" fill="#b2bf75" stroke="#73864d"/><path d="M48 83q1-7 7-8" fill="none" stroke="#715840" stroke-width="2"/><path d="M51 81q9-8 13-2-5 6-13 2" fill="#708c5c"/>' },
  rose: { liquid: '#cc8b91', dark: '#9c5b68', motif: '<path d="M48 110V91m0 13q-10 0-12-7 8-1 12 7m0-5q9 0 11-7-8 0-11 7" fill="#7e986c" stroke="#6e815e"/><circle cx="48" cy="87" r="10" fill="#ce818b"/><path d="M42 88q-1-9 7-8 8 2 4 9-3 5-9 1 0-5 5-5" fill="none" stroke="#955864" stroke-width="1.5"/>' },
  jasmine: { liquid: '#e1d09e', dark: '#a7915c', motif: '<path d="M48 110V93m0 10q-9-1-12-8 9 0 12 8m0-3q9-1 12-8-9 0-12 8" fill="#91a47d" stroke="#6d815e"/><g fill="#fff8e7" stroke="#c7b890"><ellipse cx="48" cy="80" rx="4" ry="8"/><ellipse cx="48" cy="94" rx="4" ry="8"/><ellipse cx="41" cy="87" rx="8" ry="4"/><ellipse cx="55" cy="87" rx="8" ry="4"/></g><circle cx="48" cy="87" r="3" fill="#d5ae59"/>' },
  cedar: { liquid: '#b9825c', dark: '#825238', motif: '<path d="M48 110V80m0 27-10-6m10 0 11-7m-11 1-9-6m9 1 9-6" fill="none" stroke="#776746" stroke-width="2"/><path d="M38 101q-5-2-5-8 6 1 8 8m16-8q2-7 8-6 0 6-8 9M38 89q-4-3-3-8 6 1 7 8m13-5q2-6 8-6-1 6-8 8" fill="#708760"/>' },
  vanilla: { liquid: '#d7b27d', dark: '#98714c', motif: '<path d="M42 109q2-16 11-29m-7 30q5-15 13-25" fill="none" stroke="#79533d" stroke-width="3" stroke-linecap="round"/><path d="M41 84q-7-4-7-10 8 0 12 7 4-8 12-7 0 7-8 10 8 3 6 9-7 0-10-6-4 7-11 5-1-6 6-8z" fill="#f8ead0" stroke="#c9b486"/><circle cx="46" cy="83" r="3" fill="#d6aa55"/>' },
}

/** The caller supplies a stable unique ID for SVG gradients on each mounted bench. */
export function ingredientBottle(note: Ingredient, id: string) {
  const { liquid, dark, motif } = ingredients[note]
  return `<svg viewBox="0 0 96 150" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${id}-glass" x2="1" y2=".25"><stop stop-color="#fffaf0" stop-opacity=".9"/><stop offset=".45" stop-color="#fffaf0" stop-opacity=".12"/><stop offset="1" stop-color="${dark}" stop-opacity=".34"/></linearGradient>
    <linearGradient id="${id}-liquid" x2="0" y2="1"><stop stop-color="${liquid}" stop-opacity=".5"/><stop offset="1" stop-color="${dark}" stop-opacity=".85"/></linearGradient></defs>
    <ellipse cx="48" cy="141" rx="32" ry="5" fill="#60493d" opacity=".2"/>
    <path d="M33 38h30v14l9 8q4 4 4 10v57q0 10-10 10H30q-10 0-10-10V70q0-6 4-10l9-8z" fill="#f7eedb" stroke="#9d8c73" stroke-width="2"/>
    <path d="M22 80h52v46q0 8-8 8H30q-8 0-8-8z" fill="url(#${id}-liquid)"/>
    <path d="M33 38h30v14l9 8q4 4 4 10v57q0 10-10 10H30q-10 0-10-10V70q0-6 4-10l9-8z" fill="url(#${id}-glass)"/>
    <path d="M26 72v47q0 9 6 11" fill="none" stroke="#fff9e9" stroke-width="3" opacity=".75"/>
    <rect x="30" y="77" width="36" height="42" rx="3" fill="#f7edda" stroke="#c4ad85"/><rect x="33" y="80" width="30" height="36" rx="2" fill="none" stroke="#d6c09b" stroke-width=".7"/>
    ${motif}<rect x="31" y="29" width="34" height="14" rx="3" fill="#bc9760" stroke="#84633b"/><path d="M34 33h28" stroke="#f9db9b"/>
    <path d="M37 29v-9q0-12 11-12t11 12v9" fill="#4a5148" stroke="#373e37"/><path d="M42 16v9m11-9v9" stroke="#849080"/>
  </svg>`
}

/** Small, scalable pipette artwork for an accessible button or a pointer-following element. */
export function dropperIllustration() {
  return `<svg viewBox="0 0 42 94" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><path d="M15 29h12v38l-6 18-6-18z" fill="#f8f6e9" fill-opacity=".78" stroke="#917e65" stroke-width="2"/><path d="M19 47h4v21l-2 8-2-8z" fill="#d5a965"/><rect x="11" y="20" width="20" height="14" rx="3" fill="#c39b61" stroke="#82623d"/><path d="M13 20v-7q0-10 8-10t8 10v7z" fill="#475449" stroke="#324034"/><path d="M17 10v7m8-7v7" stroke="#99a795"/></svg>`
}
