import { createElement, Dumbbell, Activity, Hand } from 'lucide'
import { t } from '../i18n/index.ts'
import {
  band, bagResult, bagTaps, bagTime, beatAt, beatGap, beats, beatWindow, benchLift, benchResult, gainText, lifts, longestLift,
  markerAt, ropeResult, type Result, type Station,
} from '../content/gym.ts'

/** What the town says when a finished game is handed over: the salon's answer and the body before and after. */
export type Trained = { status: 'trained' | 'tired' | 'top' | 'unsaved'; strength: number; levelled: boolean; top: boolean }
/** Whether a game may start now: the owner's Stamina and Strength, or bedtime and other locks the town knows of. */
export type Refusal = 'tired' | 'top' | 'late' | null

const names: Record<Station, string> = { bench: 'Weight bench', rope: 'Jump rope', bag: 'Punching bag' }
const how: Record<Station, string> = {
  bench: 'Hold Space (or press and hold the button) to lift, and let go while the marker is in the green band. Five lifts.',
  rope: 'Press Space (or tap) each time the rope reaches the bottom. Taps off the beat break your rhythm.',
  bag: 'Press Space (or tap) as fast as you can for 10 seconds.',
}
const icons = { bench: Dumbbell, rope: Activity, bag: Hand }
const results: Record<Result, string> = { ok: 'OK', good: 'Good', great: 'Great!' }
const refusals: Record<Exclude<Refusal, null>, string> = {
  tired: 'Training needs at least 25 Stamina. Try an energy drink from the café or sleep at home.',
  top: 'Your Strength is at its best: level 10.',
  late: 'It’s too late to train now.',
}
/**
 * After a game starts or ends, button presses are ignored this long, so a double click on Start does not land on Stop
 * and a last tap does not land on the result's buttons.
 */
const settle = 400

/**
 * The gym's workout panel, over the room like the talk box. It shows a station's game, its result and refusals, and
 * holds every key and tap while open, so the room, the bag and the street never see them. A game in progress belongs
 * to one attempt: `cancel` (leaving, another tab, bedtime) or a hidden tab ends it with no result and no cost, and a
 * cancelled attempt can never hand a result over.
 */
export function createWorkout(host: {
  /** Whether a game may start now (null) or why not. */
  check: () => Refusal
  /** A game started: the town notes which game and day it belongs to. */
  begun: () => void
  /** A game ran to its end: the town saves it, or returns null when the page no longer owns that game and day. */
  train: (result: Result) => Trained | null
  strength: () => number
  onClose: () => void
}) {
  const { check, train, strength, onClose } = host
  const panel = document.createElement('section')
  panel.className = 'workout'
  panel.hidden = true
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-labelledby', 'workout-name')
  const name = document.createElement('h2')
  name.id = 'workout-name'
  const line = document.createElement('p')
  const stage = document.createElement('div')
  stage.className = 'stage'
  const status = document.createElement('p')
  status.className = 'status'
  status.setAttribute('aria-live', 'polite')
  const replies = document.createElement('div')
  replies.className = 'replies'
  panel.append(name, line, stage, status, replies)
  document.querySelector('main')!.append(panel)

  let station: Station = 'bench',
    attempt = 0,
    playing = false,
    ended = 0,
    frame = 0,
    started = 0
  // The current game's input: bench releases, or rope and bag tap times (ms from the start).
  let input: number[] = [],
    pressed = -1,
    // A Space press the game took: its release belongs to the game too, never to a button drawn meanwhile.
    spaceHeld = false
  // While the panel is open the rest of the page is inert (no header link, bag, map buttons or room clicks, and Tab
  // stays in the panel); `release` gives back exactly what `hold` took. A notice added later (another tab took the
  // save) is not inert, and the cancel that comes with it releases the page.
  let held: HTMLElement[] = []
  function hold() {
    release()
    for (let el: HTMLElement = panel; el.parentElement; el = el.parentElement)
      for (const other of el.parentElement.children)
        if (other !== el && other instanceof HTMLElement && !other.inert) {
          other.inert = true
          held.push(other)
        }
  }
  function release() {
    for (const el of held) el.inert = false
    held = []
  }

  function button(id: string, label: string, run: () => void, primary = false) {
    const b = document.createElement('button')
    b.dataset.reply = id
    b.textContent = t(label)
    if (primary) b.className = 'primary'
    b.onclick = () => {
      if (performance.now() - ended < settle) return
      run()
    }
    return b
  }
  function title() {
    name.replaceChildren(createElement(icons[station]), t(names[station]))
  }
  /** The station's card: how to play, then Start, or why it cannot start. */
  function intro() {
    title()
    stage.replaceChildren()
    const refusal = check()
    line.textContent = t(how[station])
    status.textContent = refusal ? t(refusals[refusal]) : t('Each game costs 15 Stamina.')
    replies.replaceChildren(...(refusal ? [] : [button('start', 'Start', begin, true)]), button('done', 'Back to the gym', close))
    focus(refusal ? 'done' : 'start')
  }
  function focus(id: string) {
    replies.querySelector<HTMLButtonElement>(`[data-reply="${id}"]`)?.focus({ preventScroll: true })
  }

  // The game's stage: a track and marker (bench), a turning rope (rope) or a countdown and count (bag), plus the press button.
  const track = document.createElement('div')
  track.className = 'track'
  const green = document.createElement('span')
  green.className = 'band'
  green.style.left = `${band.from * 100}%`
  green.style.width = `${(band.to - band.from) * 100}%`
  const marker = document.createElement('span')
  marker.className = 'marker'
  track.append(green, marker)
  const wheel = document.createElement('div')
  wheel.className = 'wheel'
  const dot = document.createElement('span')
  wheel.append(dot)
  const big = document.createElement('strong')
  big.className = 'big'
  const press = document.createElement('button')
  press.className = 'press'
  press.type = 'button'
  press.addEventListener('pointerdown', e => {
    e.preventDefault()
    down()
  })
  for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) press.addEventListener(type, () => up())

  function begin() {
    const refusal = check()
    if (refusal) return intro()
    attempt++
    host.begun()
    playing = true
    input = []
    pressed = -1
    started = ended = performance.now()
    line.textContent = t(how[station])
    status.textContent = ''
    press.textContent = t(station === 'bench' ? 'Hold to lift' : station === 'rope' ? 'Jump' : 'Punch')
    stage.replaceChildren(station === 'bench' ? track : station === 'rope' ? wheel : big, press)
    replies.replaceChildren(button('stop', 'Stop', () => quit('Stopped. That one did not count.')))
    press.focus({ preventScroll: true })
    const mine = attempt
    const loop = () => {
      if (mine !== attempt || !playing) return
      draw(performance.now() - started)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
  }
  /** One frame of the game: move the marker or the rope, count down, and end the game when its time is up. */
  function draw(ms: number) {
    if (station === 'bench') {
      const holding = pressed >= 0 ? ms - pressed : -1
      if (holding > longestLift) {
        input.push(-1) // held too long: a missed lift
        pressed = -1
      }
      marker.style.left = `${(pressed >= 0 ? markerAt(ms - pressed) : 0) * 100}%`
      status.textContent = t('Lift {n} of {total}', { n: String(Math.min(lifts, input.length + 1)), total: String(lifts) })
      if (input.length >= lifts) finish(benchResult(input))
    } else if (station === 'rope') {
      // The dot goes round once a beat and reaches the bottom on the beat.
      const turn = (ms - beatAt(0)) / beatGap
      dot.style.transform = `rotate(${(turn - Math.floor(turn)) * 360}deg)`
      const count = Math.ceil((beatAt(0) - ms) / beatGap)
      status.textContent = count > 0 ? String(count) : t('Beat {n} of {total}', { n: String(Math.min(beats, Math.floor(turn) + 1)), total: String(beats) })
      if (ms > beatAt(beats - 1) + beatWindow + 200) finish(ropeResult(input))
    } else {
      const left = Math.max(0, Math.ceil((bagTime - ms) / 1000))
      big.textContent = String(bagTaps(input))
      status.textContent = t('{n} seconds left', { n: String(left) })
      if (ms >= bagTime) finish(bagResult(input))
    }
  }
  function down() {
    if (!playing) return
    const ms = performance.now() - started
    if (station === 'bench') {
      if (pressed < 0 && input.length < lifts) pressed = ms
    } else input.push(ms)
    press.classList.add('down')
  }
  function up() {
    press.classList.remove('down')
    if (!playing || station !== 'bench' || pressed < 0) return
    const ms = performance.now() - started
    input.push(benchLift(ms - pressed)) // a release noticed after the 3 s cutoff is still a miss
    pressed = -1
  }
  /** End the attempt with nothing counted (Stop, a hidden tab, leaving the room). */
  function quit(message: string) {
    if (!playing) return
    stopGame()
    stage.replaceChildren()
    status.textContent = t(message)
    replies.replaceChildren(button('again', 'Try again', begin, true), button('done', 'Back to the gym', close))
    focus('done')
  }
  function stopGame() {
    attempt++
    playing = false
    ended = performance.now()
    cancelAnimationFrame(frame)
    press.classList.remove('down')
  }
  function finish(result: Result | null) {
    stopGame()
    stage.replaceChildren()
    if (!result) {
      status.textContent = t('Nothing counted. Have another go?')
      replies.replaceChildren(button('again', 'Try again', begin, true), button('done', 'Back to the gym', close))
      return focus('done')
    }
    const gain = gainText(result, strength())
    // Only a game that ran to its end gets here (a cancelled attempt's frame loop stops first). The town checks the
    // page still owns the save, on the same game and day, before the salon saves it; null means it did not.
    const done = train(result)
    if (!done || done.status !== 'trained') {
      status.textContent = t(done?.status === 'unsaved' ? 'That workout could not be saved, so it did not count.' : done ? refusals[done.status as 'tired' | 'top'] : 'That workout did not count.')
      replies.replaceChildren(button('done', 'Back to the gym', close))
      return focus('done')
    }
    // The result takes the panel's top line; a level-up adds the coach's cheer below it.
    line.textContent = t('{result} +{n}% Strength', { result: t(results[result]), n: gain })
    status.textContent = done.top
      ? t('Strength level {n}! Coach Marcus: “You’ve done it. That’s as strong as it gets.”', { n: String(done.strength) })
      : done.levelled
        ? t('Strength level {n}! Coach Marcus: “That’s the way. You’re getting stronger.”', { n: String(done.strength) })
        : ''
    const again = check() === null
    replies.replaceChildren(...(again ? [button('again', 'Again', begin, true)] : []), button('done', 'Back to the gym', close))
    focus('done')
  }
  function close() {
    if (panel.hidden) return
    if (playing) stopGame()
    panel.hidden = true
    release()
    onClose()
  }

  panel.addEventListener('keydown', e => {
    if (e.code === 'Space' && playing) {
      e.preventDefault()
      if (!e.repeat) {
        spaceHeld = true
        down()
      }
    } else if (e.code === 'Tab') {
      // Tab and Shift+Tab go round the panel's own buttons; leaving for the browser's toolbar would end the game.
      e.preventDefault()
      const list = [...panel.querySelectorAll('button')]
      const at = list.indexOf(document.activeElement as HTMLButtonElement)
      list[(at + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus({ preventScroll: true })
    } else if (e.code === 'Escape') {
      e.preventDefault()
      if (playing) quit('Stopped. That one did not count.')
      else close()
    } else if (!playing && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
      e.preventDefault()
      const list = [...replies.querySelectorAll('button')]
      const at = list.indexOf(document.activeElement as HTMLButtonElement)
      const by = e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : -1
      list[(at + by + list.length) % list.length]?.focus({ preventScroll: true })
    }
    // Every key stays in the panel: no walking, no bag, no door while a workout is open.
    e.stopPropagation()
  })
  panel.addEventListener('keyup', e => {
    // Only the release of a press the game took is the game's: outside a game Space presses the focused button as usual.
    if (e.code === 'Space' && spaceHeld) {
      e.preventDefault()
      spaceHeld = false
      up()
    }
    e.stopPropagation()
  })
  // A press anywhere outside the open panel (the inert room, say) must not take focus away from it, or a held Space's
  // release would go to the page; preventing the mousedown keeps focus where it is and still lets clicks happen.
  document.addEventListener('mousedown', e => {
    if (!panel.hidden && !panel.contains(e.target as Node)) e.preventDefault()
  }, true)
  // A hidden tab or a window that lost focus ends the game: its timing could not be fair.
  document.addEventListener('visibilitychange', () => document.hidden && quit('Stopped while you were away. That one did not count.'))
  window.addEventListener('blur', () => quit('Stopped while you were away. That one did not count.'))

  return {
    get open() {
      return !panel.hidden
    },
    get playing() {
      return playing
    },
    /** Open a station's card. */
    start(next: Station) {
      station = next
      panel.hidden = false
      spaceHeld = false
      hold()
      intro()
    },
    /** Leave without the owner choosing to (left the room, another tab, bedtime): no result, no cost, no callback. */
    cancel() {
      if (playing) stopGame()
      panel.hidden = true
      release()
    },
    close,
    /** Put focus back in the panel (after a redraw elsewhere took it). */
    focus() {
      if (!panel.hidden) (playing ? press : replies.querySelector('button'))?.focus({ preventScroll: true })
    },
  }
}
