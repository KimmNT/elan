import type { SalonGame } from '../game/api.ts'
import { lessons, lessonCost, passScore, permitCost, type Lesson } from '../content/study.ts'
import { t } from '../i18n/index.ts'
import './study.css'
import { createPerfumeStudy } from './perfume-study.ts'

const titles: Record<Lesson, string> = {
  area: 'Choose the area',
  pressure: 'Match the pressure',
  strokes: 'Follow the strokes',
}
const instructions: Record<Lesson, string> = {
  area: 'Read the guest’s request and select the area they want you to work on.',
  pressure: 'Adjust the pressure to match the guest’s request, then apply it.',
  strokes: 'Follow the treatment card from left to right. Choose one stroke at a time.',
}
const areas = ['Shoulders', 'Back area', 'Legs']
const pressures = ['Gentle', 'Medium', 'Firm']
const strokes = ['Glide', 'Circle', 'Press']
const rounds = 10

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
  const el = document.createElement(tag)
  el.className = className
  el.textContent = text
  return el
}

/** Ten requests, with every choice represented and a fresh order on each attempt. */
function requests() {
  const values = Array.from({ length: rounds }, (_, i) => i % 3)
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const previous = values[i]
    values[i] = values[j]
    values[j] = previous
  }
  return values
}

export function createStudy() {
  let dialog: HTMLDialogElement | undefined
  let watch: number | undefined

  function close() {
    window.clearInterval(watch)
    watch = undefined
    const old = dialog
    dialog = undefined
    old?.close()
    old?.remove()
  }

  function show(place: 'library' | 'cityhall', game: SalonGame, active: () => boolean) {
    close()
    if (!active()) return
    const panel = element('dialog', '', 'spa-study')
    panel.setAttribute('aria-labelledby', 'spa-study-title')
    dialog = panel

    // A detached dialog or a stale page can never submit a result, including on a queued click.
    function valid() {
      if (dialog !== panel || !panel.open) return false
      if (active()) return true
      close()
      return false
    }
    function button(label: string, run: () => void, opts: { primary?: boolean; disabled?: boolean } = {}) {
      const b = element('button', t(label), opts.primary ? 'study-primary' : '')
      b.type = 'button'
      b.disabled = !!opts.disabled
      b.onclick = () => {
        if (panel.contains(b) && !b.disabled && valid()) run()
      }
      return b
    }
    function stamina() {
      return t('Stamina remaining: {n}', { n: Math.floor(game.state.stamina) })
    }
    function progress() {
      return t('{n} of {total} lessons passed', { n: game.state.spaLessons.length, total: lessons.length })
    }
    function page(title: string, description: string) {
      const heading = element('h2', t(title))
      heading.id = 'spa-study-title'
      heading.tabIndex = -1
      const head = element('div', '', 'study-heading')
      head.append(heading, button('Close', close))
      const summary = element('p', description, 'study-summary')
      const body = element('div', '', 'study-body')
      panel.replaceChildren(head, summary, body)
      heading.focus({ preventScroll: true })
      panel.scrollTop = 0
      return body
    }
    function actions(...buttons: HTMLButtonElement[]) {
      const row = element('div', '', 'study-actions')
      row.append(...buttons)
      return row
    }
    function status(message: string) {
      const line = element('p', message, 'study-status')
      line.setAttribute('role', 'status')
      return line
    }
    const perfume = createPerfumeStudy({ game, valid, page, button, actions, status, stamina, backLibrary: library, backCityHall: cityhall })
    function library() {
      const body = page('Spa study at the Library', progress() + ' · ' + stamina())
      body.append(actions(button('Massage & Spa', library, { primary: true }), button('Perfume Shop', perfume.library)))
      body.append(element('p', t('Pass all three lessons with at least {score}%. Each completed attempt costs {cost} Stamina.', { score: passScore, cost: lessonCost })))
      if (game.state.spaLessons.length === lessons.length) {
        body.append(status(t(game.state.spaPermit ? 'Your spa permit is ready. Visit any vacant shop.' : 'All lessons passed. Visit City Hall to buy your spa permit.')))
      }
      const list = element('div', '', 'study-lessons')
      for (const lesson of lessons) {
        const done = game.state.spaLessons.includes(lesson)
        const item = element('div', '', 'study-lesson')
        const start = button(done ? 'Passed' : 'Study', () => begin(lesson), {
          primary: !done, disabled: done || game.state.stamina < lessonCost,
        })
        start.setAttribute('aria-label', t(titles[lesson]) + ' · ' + start.textContent)
        item.append(element('h3', t(titles[lesson])), element('p', t(instructions[lesson])), start)
        list.append(item)
      }
      body.append(list)
      if (game.state.stamina < lessonCost) body.append(status(t('You need {cost} Stamina. Try an energy drink from the café or sleep at home.', { cost: lessonCost })))
    }
    function cityhall(message = '') {
      const body = page('Spa permit at City Hall', progress())
      body.append(actions(button('Massage & Spa', () => cityhall(), { primary: true }), button('Perfume Shop', perfume.cityhall)))
      body.append(element('p', t('Your wallet: {n} coins', { n: game.state.cash })))
      const done = game.state.spaPermit
      const trained = lessons.every(lesson => game.state.spaLessons.includes(lesson))
      body.append(status(message || t(done ? 'Your spa permit is ready. Visit any vacant shop.'
        : !trained ? 'Visit the Library and pass all three lessons first.'
        : 'A Massage & Spa permit costs {cost} coins.', { cost: permitCost })))
      if (!done) {
        if (trained && game.state.cash < permitCost) body.append(element('p', t('You need {cost} coins to obtain the permit.', { cost: permitCost })))
        const buy = button('Buy spa permit', () => {
          if (!valid()) return
          const result = game.buySpaPermit()
          const messages = {
            issued: 'Permit issued! Visit any vacant shop.',
            done: 'Your spa permit is ready. Visit any vacant shop.',
            untrained: 'Visit the Library and pass all three lessons first.',
            poor: 'You need {cost} coins to obtain the permit.',
            unsaved: 'The permit could not be saved. Please try again.',
          }
          if (valid()) cityhall(t(messages[result], { cost: permitCost }))
        }, { primary: true, disabled: !trained || game.state.cash < permitCost })
        buy.textContent = t('Buy spa permit · {cost} coins', { cost: permitCost })
        body.append(actions(buy))
      }
    }

    function begin(lesson: Lesson) {
      if (!valid()) return
      if (game.state.spaLessons.includes(lesson) || game.state.stamina < lessonCost) return library()
      const targets = requests()
      let trial = 0
      let correct = 0
      let submitted = false

      function finish() {
        if (submitted || trial !== rounds || !valid()) return
        submitted = true
        const score = Math.round(correct * 100 / rounds)
        const result = game.studySpa(lesson, score)
        if (!valid()) return
        const body = page(titles[lesson], stamina() + ' · ' + progress())
        body.append(element('strong', t('Score: {score}%', { score }), 'study-score'))
        const messages = {
          passed: 'Lesson passed!',
          failed: 'Keep practising. You need {score}% to pass.',
          tired: 'You need {cost} Stamina. Try an energy drink from the café or sleep at home.',
          done: 'You have already passed this lesson.',
          unsaved: 'The result could not be saved. Please try again.',
        }
        body.append(status(t(messages[result], { score: passScore, cost: lessonCost })))
        if (lessons.every(id => game.state.spaLessons.includes(id))) {
          body.append(element('p', t(game.state.spaPermit ? 'Your spa permit is ready. Visit any vacant shop.' : 'All lessons passed. Visit City Hall to buy your spa permit.')))
        }
        const retry = result !== 'passed' && result !== 'done' && game.state.stamina >= lessonCost
        body.append(actions(
          ...(retry ? [button('Try again', () => begin(lesson), { primary: true })] : []),
          button('Back to lessons', library),
        ))
      }

      function draw() {
        const body = page(titles[lesson], t('Step {n} of {total}', { n: trial + 1, total: rounds }) + ' · ' + stamina())
        const meter = element('progress')
        meter.max = rounds
        meter.value = trial
        meter.setAttribute('aria-label', t('Lesson progress'))
        body.append(meter, element('p', t(instructions[lesson])))
        const target = targets[trial]
        const stage = element('div', '', 'study-stage')
        const feedback = status('')
        const choices = element('div', '', 'study-choices')
        let answered = false
        function answer(value: number) {
          if (answered || !valid()) return
          answered = true
          const right = value === target
          if (right) correct++
          trial++
          stage.querySelectorAll<HTMLInputElement | HTMLButtonElement>('button, input').forEach(control => control.disabled = true)
          meter.value = trial
          feedback.textContent = t(right ? 'Correct!' : 'The correct choice was {choice}.', {
            choice: t((lesson === 'area' ? areas : lesson === 'pressure' ? pressures : strokes)[target]),
          })
          if (trial === rounds) return finish()
          const next = button('Next step', draw, { primary: true })
          choices.append(next)
          next.focus({ preventScroll: true })
        }

        if (lesson === 'area') {
          stage.append(element('strong', t('Guest requests: {area}', { area: t(areas[target]) })))
          const bodyMap = element('div', '', 'study-body-map')
          for (const [index, area] of areas.entries()) {
            const region = button(area, () => answer(index))
            region.classList.add('study-region', 'region-' + index)
            bodyMap.append(region)
          }
          stage.append(bodyMap)
        } else if (lesson === 'pressure') {
          stage.append(element('strong', t('Guest requests: {pressure}', { pressure: t(pressures[target]) })))
          const gauge = element('div', '', 'study-gauge')
          const control = element('input')
          control.type = 'range'
          control.min = '0'
          control.max = '2'
          control.step = '1'
          control.value = '1'
          control.setAttribute('aria-label', t('Pressure'))
          const current = element('output')
          function update() {
            current.value = t(pressures[Number(control.value)])
            control.setAttribute('aria-valuetext', current.value)
          }
          control.oninput = update
          update()
          const scale = element('div', '', 'study-scale')
          scale.append(...pressures.map(label => element('span', t(label))))
          gauge.append(current, control, scale)
          stage.append(gauge, button('Apply pressure', () => answer(Number(control.value)), { primary: true }))
        } else {
          // Three treatment cards contain ten strokes in total. The active step is shown,
          // so the player practises following an order without a memory or speed test.
          const start = trial < 3 ? 0 : trial < 6 ? 3 : 6
          const end = start === 6 ? rounds : start + 3
          const sequence = element('ol', '', 'study-sequence')
          for (let i = start; i < end; i++) {
            const step = element('li', t(strokes[targets[i]]))
            if (i === trial) step.setAttribute('aria-current', 'step')
            if (i < trial) step.classList.add('completed')
            sequence.append(step)
          }
          const tools = element('div', '', 'study-stroke-tools')
          for (const [index, stroke] of strokes.entries()) {
            const pick = button(stroke, () => answer(index))
            const mark = element('span', ['↔', '↻', '↓'][index], 'study-stroke-mark')
            mark.setAttribute('aria-hidden', 'true')
            pick.prepend(mark)
            tools.append(pick)
          }
          stage.append(sequence, tools)
        }
        body.append(stage, feedback, choices, actions(button('Back to lessons', library)))
      }
      draw()
    }

    panel.addEventListener('cancel', event => { event.preventDefault(); close() })
    panel.addEventListener('close', () => { if (dialog === panel) close() })
    panel.addEventListener('keydown', event => {
      // Holding a key must not submit a chain of answers.
      if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
      event.stopPropagation()
    })
    panel.addEventListener('keyup', event => event.stopPropagation())
    document.body.append(panel)
    panel.showModal()
    if (place === 'library') library()
    else cityhall()
    watch = window.setInterval(valid, 300)
  }

  return { get open() { return !!dialog?.open }, close, show }
}
