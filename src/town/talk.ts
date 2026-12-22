import { shopkeepers, trendingStyles } from '../content/shopkeepers.ts'
import { t, tn } from '../i18n/index.ts'
import type { Store } from '../ui/shop.ts'

const choices = [
  ['shop', 'Show me what you have'],
  ['news', 'What’s new?'],
  ['town', 'Ask about the town'],
  ['bye', 'Goodbye'],
] as const
type Choice = (typeof choices)[number][0]

/**
 * The talk box at the bottom of a store: the shopkeeper's name, what they say, and the owner's replies.
 * It sits over the room rather than covering it. Arrow keys move between replies, Enter picks one, Escape ends the talk.
 */
export function createTalk(onShop: () => void, onClose: () => void) {
  const panel = document.createElement('section')
  panel.className = 'talk'
  panel.hidden = true
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-labelledby', 'talk-name')
  const name = document.createElement('h2')
  name.id = 'talk-name'
  const line = document.createElement('p')
  line.setAttribute('aria-live', 'polite')
  const replies = document.createElement('div')
  replies.className = 'replies'
  panel.append(name, line, replies)
  document.querySelector('main')!.append(panel)

  let store: Store = 'supply',
    trend = '',
    turn = { news: 0, town: 0 }

  function buttons() {
    return [...replies.querySelectorAll('button')]
  }
  function show(text: string, values?: Record<string, string>) {
    line.textContent = t(text, values)
    replies.replaceChildren(
      ...choices.map(([id, label]) => {
        const button = document.createElement('button')
        button.dataset.reply = id
        button.textContent = t(label)
        button.onclick = () => pick(id)
        return button
      }),
    )
  }
  function pick(id: Choice) {
    const keeper = shopkeepers[store]
    if (id === 'shop') return onShop()
    if (id === 'bye') return close()
    if (id === 'news') {
      // The Nail supply's news starts with this week's trending styles, one at a time (some names hold a "·" already).
      const styles = store === 'supply' ? trendingStyles(trend) : []
      const lines: [string, Record<string, string>?][] = [
        ...styles.map(style => ['Everyone is asking for {style} this week.', { style: tn(style) }] as [string, Record<string, string>]),
        ...keeper.news.map(line => [line] as [string]),
      ]
      show(...lines[turn.news++ % lines.length])
    } else show(keeper.town[turn.town++ % keeper.town.length])
    focusReply(id)
  }
  function focusReply(id: Choice) {
    buttons().find(b => b.dataset.reply === id)?.focus({ preventScroll: true })
  }
  function close() {
    if (panel.hidden) return
    panel.hidden = true
    onClose()
  }
  panel.addEventListener('keydown', e => {
    const list = buttons()
    const at = list.indexOf(document.activeElement as HTMLButtonElement)
    if (e.code === 'Escape') {
      e.preventDefault()
      close()
    } else if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.code)) {
      e.preventDefault()
      const by = e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : -1
      list[(at + by + list.length) % list.length]?.focus({ preventScroll: true })
    }
    // Keys used here never reach the street's walking keys.
    e.stopPropagation()
  })

  return {
    get open() {
      return !panel.hidden
    },
    /** Start a conversation: the greeting and the four replies. */
    start(next: Store, weekTrend: string) {
      store = next
      trend = weekTrend
      turn = { news: 0, town: 0 }
      name.textContent = shopkeepers[store].name
      show(shopkeepers[store].greeting)
      panel.hidden = false
      focusReply('shop')
    },
    /** Back from the catalog: the replies again, with the shopkeeper's greeting line kept short. */
    resume() {
      show('Anything else I can help with?')
      panel.hidden = false
      focusReply('shop')
    },
    /** Close without the owner choosing to (another tab took over, the save changed): no callbacks. */
    hide() {
      panel.hidden = true
    },
    close,
  }
}
