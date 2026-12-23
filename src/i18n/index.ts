import { vi } from './vi.ts'

/**
 * Player-facing text is written in English in the code and looked up here by that English text.
 * `{name}` slots are filled after the lookup, so one entry covers every guest, amount or count.
 * Text with no entry stays English, which keeps a half-translated build playable.
 */
export type Language = 'en' | 'vi'
export const languages: { id: Language; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'vi', name: 'Tiếng Việt' },
]
const storageKey = 'elan.language'
// Where one English word means two things, the code uses a longer key and English shows the short word.
const en: Record<string, string> = {
  'Water bill': 'Water', 'Pet type': 'Pet',
  // The owner's townhouse in town, not the landing page ('Home', 'Go home').
  'Home (townhouse)': 'Home', 'Go home (townhouse)': 'Go home',
}
const tables: Record<Language, Record<string, string>> = { en, vi }

function stored(): Language {
  try {
    const value = localStorage.getItem(storageKey)
    if (value === 'en' || value === 'vi') return value
  } catch { /* Storage blocked: use English. */ }
  return 'en'
}

export const language: Language = stored()
// Tests load game modules in Node, where there is no page.
if (typeof document !== 'undefined') document.documentElement.lang = language

// Development builds list English text that has no Vietnamese entry yet: read `__untranslated` in the console.
const missing = import.meta.env?.DEV ? new Set<string>() : null
if (missing) (globalThis as { __untranslated?: Set<string> }).__untranslated = missing
// Some labels pass through t() twice; text that is already a translation is not reported as missing.
const translated = missing ? new Set(Object.values(vi)) : null

export function t(text: string, values?: Record<string, string | number>): string {
  const table = tables[language]
  let result = text
  const found = table[text]
  if (found !== undefined) result = found
  else if (missing && language !== 'en' && text.trim() && !text.startsWith('#') && !translated?.has(text)) missing.add(text)
  if (values) result = result.replace(/\{(\w+)\}/g, (slot, name: string) => name in values ? String(values[name]) : slot)
  return result
}

/**
 * Translates a content name built from parts, such as "Rose pink · Glitter" or a recipe formula
 * "Bare pink → Dotting pen → Glass top". Each part is looked up on its own.
 */
export function tn(name: string): string {
  if (language === 'en') return name
  return name.split(/( · | → |, )/).map((part, i) => i % 2 ? part : t(part)).join('')
}

/** Lower-cases English mid-sentence; Vietnamese names keep their case. */
const lower = (name: string) => language === 'en' ? name.toLowerCase() : tn(name).toLowerCase()

/**
 * Guest reviews are saved as English sentences, so a saved day reads in either language.
 * Each known sentence is matched here and rebuilt in the current language.
 */
export function review(comment: string): string {
  if (language === 'en') return comment
  const patterns: [RegExp, string][] = [
    [/^Just the shade I asked for!/, 'Just the shade I asked for!'],
    [/^Right shade, but I wanted (.+?)\./, 'Right shade, but I wanted {0}.'],
    [/^I asked for (.+?)\./, 'I asked for {0}.'],
    [/^You really know my taste!/, 'You really know my taste!'],
    [/^I like the nod to (.+?)\./, 'I like the nod to {0}.'],
    [/^Next time, try something inspired by (.+?)\./, 'Next time, try something inspired by {0}.'],
  ]
  let rest = comment, result = ''
  for (const [pattern, key] of patterns) {
    const match = rest.match(pattern)
    if (!match) continue
    // The saved part is lower-cased English, so look it up with a capital first letter.
    const part = match[1] ? lower(match[1].charAt(0).toUpperCase() + match[1].slice(1)) : ''
    result = t(key).replace('{0}', part)
    rest = rest.slice(match[0].length).trim()
    break
  }
  if (rest) result += (result ? ' ' : '') + t(rest)
  return result
}

/** Saves the choice and reloads, so every panel, label and canvas is drawn again in the new language. */
export function setLanguage(next: Language, beforeReload?: () => void) {
  if (next === language) return
  try { localStorage.setItem(storageKey, next) } catch { return }
  beforeReload?.()
  location.reload()
}

/**
 * Translates static markup: `data-t` replaces an element's text, and `data-t-<attribute>` replaces
 * that attribute (for example `data-t-aria-label`). The English stays in the HTML as the key.
 */
export function translatePage(root: ParentNode = document) {
  if (language === 'en') return
  for (const element of root.querySelectorAll<HTMLElement>('[data-t]')) element.textContent = t(element.textContent ?? '')
  for (const element of root.querySelectorAll<HTMLElement>('*')) {
    for (const attribute of [...element.attributes]) {
      if (!attribute.name.startsWith('data-t-')) continue
      const target = attribute.name.slice(7)
      const source = element.getAttribute(target)
      if (source) element.setAttribute(target, t(source))
    }
  }
  document.title = t(document.title)
}
