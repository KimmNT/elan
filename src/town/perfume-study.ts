import type { SalonGame } from '../game/api.ts'
import { tops, hearts, bases, papers, decorations, perfumeLessons, lessonRequestFor, type PerfumeLesson } from '../content/perfume.ts'
import { lessonCost, passScore, permitCost } from '../content/study.ts'
import { blendText } from '../perfume/blend-i18n.ts'
import { t } from '../i18n/index.ts'

type UI = {
  game: SalonGame; valid: () => boolean
  page: (title: string, description: string) => HTMLElement
  button: (label: string, run: () => void, opts?: { primary?: boolean; disabled?: boolean }) => HTMLButtonElement
  actions: (...buttons: HTMLButtonElement[]) => HTMLElement
  status: (message: string) => HTMLElement
  stamina: () => string
  backLibrary: () => void; backCityHall: () => void
}
const optionsByField = { top: tops, heart: hearts, base: bases, paper: papers, decoration: decorations }
const titles: Record<PerfumeLesson, string> = { notes: 'Match the notes', drops: 'Measure the drops', packaging: 'Choose the packaging' }
const descriptions: Record<PerfumeLesson, string> = {
  notes: 'Choose the requested fragrance note.',
  drops: 'Measure the requested number of drops.',
  packaging: 'Choose the requested wrapping paper or decoration.',
}
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '') {
  const node = document.createElement(tag)
  node.textContent = text
  return node
}

export function createPerfumeStudy(ui: UI) {
  const { game, valid, page, button, actions, status, stamina } = ui
  const progress = () => t('{n} of {total} lessons passed', { n: game.state.perfumeLessons.length, total: perfumeLessons.length })
  function library() {
    const body = page('Perfume study at the Library', progress() + ' · ' + stamina())
    body.append(actions(button('Massage & Spa', ui.backLibrary), button('Perfume Shop', library, { primary: true })))
    body.append(el('p', t('Pass all three lessons with at least {score}%. Each completed attempt costs {cost} Stamina.', { score: passScore, cost: lessonCost })))
    if (perfumeLessons.every(id => game.state.perfumeLessons.includes(id))) body.append(status(t(game.state.perfumePermit ? 'Your perfume permit is ready. Visit any vacant shop.' : 'All lessons passed. Visit City Hall to buy your perfume permit.')))
    const list = el('div'); list.className = 'study-lessons'
    for (const lesson of perfumeLessons) {
      const done = game.state.perfumeLessons.includes(lesson)
      const item = el('div'); item.className = 'study-lesson'
      const start = button(done ? 'Passed' : 'Study', () => begin(lesson), { primary: !done, disabled: done || game.state.stamina < lessonCost })
      start.setAttribute('aria-label', t(titles[lesson]) + ' · ' + start.textContent)
      item.append(el('h3', t(titles[lesson])), el('p', t(descriptions[lesson])), start)
      list.append(item)
    }
    body.append(list)
    if (game.state.stamina < lessonCost) body.append(status(t('You need {cost} Stamina. Try an energy drink from the café or sleep at home.', { cost: lessonCost })))
  }
  function cityhall(message = '') {
    const body = page('Perfume permit at City Hall', progress())
    body.append(actions(button('Massage & Spa', ui.backCityHall), button('Perfume Shop', () => cityhall(), { primary: true })))
    body.append(el('p', t('Your wallet: {n} coins', { n: game.state.cash })))
    const trained = perfumeLessons.every(id => game.state.perfumeLessons.includes(id))
    const done = game.state.perfumePermit
    body.append(status(message || t(done ? 'Your perfume permit is ready. Visit any vacant shop.' : !trained ? 'Visit the Library and pass all three lessons first.' : 'A Perfume Shop permit costs {cost} coins.', { cost: permitCost })))
    if (!done) {
      if (trained && game.state.cash < permitCost) body.append(el('p', t('You need {cost} coins to obtain the permit.', { cost: permitCost })))
      const buy = button('Buy perfume permit', () => {
        if (!valid()) return
        const result = game.buyPerfumePermit()
        const messages = { issued: 'Perfume permit issued! Visit any vacant shop.', done: 'Your perfume permit is ready. Visit any vacant shop.', untrained: 'Visit the Library and pass all three lessons first.', poor: 'You need {cost} coins to obtain the permit.', unsaved: 'The permit could not be saved. Please try again.' }
        if (valid()) cityhall(t(messages[result], { cost: permitCost }))
      }, { primary: true, disabled: !trained || game.state.cash < permitCost })
      buy.textContent = t('Buy perfume permit · {cost} coins', { cost: permitCost })
      body.append(actions(buy))
    }
  }
  function begin(lesson: PerfumeLesson) {
    if (!valid()) return
    if (game.state.perfumeLessons.includes(lesson) || game.state.stamina < lessonCost) return library()
    const guests = Array.from({ length: 10 }, (_, i) => i + 1)
    for (let i = guests.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [guests[i], guests[j]] = [guests[j], guests[i]] }
    let trial = 0, correct = 0, submitted = false
    function finish() {
      if (submitted || trial !== guests.length || !valid()) return
      submitted = true
      const score = Math.round(correct * 100 / guests.length)
      const result = game.studyPerfume(lesson, score)
      if (!valid()) return
      const body = page(titles[lesson], stamina() + ' · ' + progress())
      const scoreNode = el('strong', t('Score: {score}%', { score })); scoreNode.className = 'study-score'; body.append(scoreNode)
      const messages = { passed: 'Lesson passed!', failed: 'Keep practising. You need {score}% to pass.', tired: 'You need {cost} Stamina. Try an energy drink from the café or sleep at home.', done: 'You have already passed this lesson.', unsaved: 'The result could not be saved. Please try again.' }
      body.append(status(t(messages[result], { score: passScore, cost: lessonCost })))
      body.append(actions(...(result !== 'passed' && result !== 'done' && game.state.stamina >= lessonCost ? [button('Try again', () => begin(lesson), { primary: true })] : []), button('Back to lessons', library)))
    }
    function draw() {
      const body = page(titles[lesson], t('Step {n} of {total}', { n: trial + 1, total: guests.length }) + ' · ' + stamina())
      const meter = el('progress'); meter.max = guests.length; meter.value = trial; meter.setAttribute('aria-label', t('Lesson progress'))
      const stage = el('div'); stage.className = 'study-stage'
      const request = lessonRequestFor(guests[trial])
      const part = trial % 3
      const field = lesson === 'packaging' ? (trial % 2 ? 'decoration' : 'paper') : (['top', 'heart', 'base'] as const)[part]
      const target = lesson === 'drops' ? request.drops[part] : request[field]
      const options = lesson === 'drops' ? [1, 2, 3, 4] : optionsByField[field]
      const label = (value: typeof options[number]) => typeof value === 'number' ? String(value) : blendText(value)
      stage.append(el('strong', lesson === 'drops'
        ? blendText(field) + ' · ' + (request.drops[part] === 1 ? blendText('oneDrop') : blendText('dropCount', { count: target }))
        : t('Requested {part}: {choice}', { part: blendText(field), choice: label(target) })))
      const choices = el('div'); choices.className = 'study-choices'
      const feedback = status('')
      let answered = false
      for (const value of options) choices.append(button(label(value), () => {
        if (answered || !valid()) return
        answered = true
        if (value === target) correct++
        trial++
        choices.querySelectorAll('button').forEach(b => { b.disabled = true })
        meter.value = trial
        feedback.textContent = t(value === target ? 'Correct!' : 'The correct choice was {choice}.', { choice: label(target) })
        if (trial === guests.length) return finish()
        const next = button('Next step', draw, { primary: true }); choices.append(next); next.focus({ preventScroll: true })
      }))
      stage.append(choices)
      body.append(meter, el('p', t(descriptions[lesson])), stage, feedback, actions(button('Back to lessons', library)))
    }
    draw()
  }
  return { library, cityhall }
}
