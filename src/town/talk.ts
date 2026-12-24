import { shopkeepers, trendingStyles, type Shopkeeper } from '../content/shopkeepers.ts'
import { foodHosts, lilyScene } from '../content/food-hosts.ts'
import { coach } from '../content/gym.ts'
import { t, tn } from '../i18n/index.ts'
import type { Room } from './interior.ts'

const choices = [
  ['shop', 'Show me what you have'],
  ['news', 'What’s new?'],
  ['town', 'Ask about the town'],
  ['bye', 'Goodbye'],
] as const
type Choice = (typeof choices)[number][0]

const isFood = (room: Room) => room === 'restaurant' || room === 'cafe'
/** Who stands behind the counter of a room. */
export const hostOf = (room: Room): Shopkeeper => (isFood(room) ? foodHosts[room as 'restaurant' | 'cafe'] : shopkeepers[room as keyof typeof shopkeepers])

/**
 * The talk box at the bottom of a room: who is speaking, what they say, and the owner's replies.
 * It sits over the room rather than covering it. Arrow keys move between replies, Enter picks one, Escape ends the talk.
 * Behind a counter it is the host (the store's catalog, or the restaurant's or café's menu); at her café table, Lily.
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

  let room: Room = 'supply',
    trend = '',
    turn = { news: 0, town: 0 },
    lily = false

  function buttons() {
    return [...replies.querySelectorAll('button')]
  }
  function reply(id: string, label: string, run: () => void) {
    const button = document.createElement('button')
    button.dataset.reply = id
    button.textContent = t(label)
    button.onclick = run
    return button
  }
  function show(text: string, values?: Record<string, string>) {
    line.textContent = t(text, values)
    replies.replaceChildren(
      ...choices.map(([id, label]) => reply(id, id === 'shop' && isFood(room) ? 'See the menu' : label, () => pick(id))),
    )
  }
  function pick(id: Choice) {
    const keeper = hostOf(room)
    if (id === 'shop') return onShop()
    if (id === 'bye') return close()
    if (id === 'news') {
      // The Nail supply's news starts with this week's trending styles, one at a time (some names hold a "·" already).
      const styles = room === 'supply' ? trendingStyles(trend) : []
      const lines: [string, Record<string, string>?][] = [
        ...styles.map(style => ['Everyone is asking for {style} this week.', { style: tn(style) }] as [string, Record<string, string>]),
        ...keeper.news.map(line => [line] as [string]),
      ]
      show(...lines[turn.news++ % lines.length])
    } else show(keeper.town[turn.town++ % keeper.town.length])
    focusReply(id)
  }
  /** Lily's scene: her line and the owner's two replies; each reply has her answer, then another try or goodbye. */
  function scene() {
    line.textContent = t(lilyScene.line)
    replies.replaceChildren(
      ...lilyScene.replies.map(([label, answer], i) =>
        reply('lily' + i, label, () => {
          line.textContent = t(answer)
          replies.replaceChildren(reply('again', 'Try another reply', () => (scene(), focusReply('lily0'))), reply('bye', 'Goodbye', close))
          focusReply('again')
        }),
      ),
      reply('bye', 'Goodbye', close),
    )
  }
  function focusReply(id: string) {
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
    /** Whether the conversation open now is with Lily. */
    get withLily() {
      return !panel.hidden && lily
    },
    /** Start a conversation with the host behind the counter: the greeting and the four replies. */
    start(next: Room, weekTrend: string) {
      room = next
      trend = weekTrend
      turn = { news: 0, town: 0 }
      lily = false
      name.textContent = hostOf(room).name
      show(hostOf(room).greeting)
      panel.hidden = false
      focusReply('shop')
    },
    /** Sit down with Lily at her café table. */
    lily() {
      lily = true
      name.textContent = lilyScene.name
      scene()
      panel.hidden = false
      focusReply('lily0')
    },
    /** The gym's coach: a greeting, how training works, goodbye. No host, no catalog. */
    coach() {
      lily = false
      name.textContent = t(coach.name)
      const greet = () => {
        line.textContent = t(coach.greeting)
        replies.replaceChildren(
          reply('tips', 'How does training work?', () => {
            line.textContent = t(coach.tips)
            replies.replaceChildren(reply('bye', 'Thanks, Coach', close))
            focusReply('bye')
          }),
          reply('bye', 'Goodbye', close),
        )
      }
      greet()
      panel.hidden = false
      focusReply('tips')
    },
    /** Back from the catalog or menu: the replies again, with the host's greeting line kept short. */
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
