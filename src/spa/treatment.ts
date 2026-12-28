import { treatmentText as t } from './treatment-i18n.ts'
import { areas, createTreatment, pressures } from './treatment-session.ts'
import { beginTrace, guides, type Point } from './treatment-trace.ts'
import './treatment.css'

const activePanels = new WeakMap<HTMLElement, () => void>()

/** Mount one guest's treatment. Finish and cancel close it; the returned teardown is silent. */
export function startTreatment(host: HTMLElement, onFinish: (score: number) => void, onCancel: () => void, guestId: number): () => void {
  activePanels.get(host)?.()
  const document = host.ownerDocument
  const previousFocus = document.activeElement
  const treatment = createTreatment(guestId)
  const { request } = treatment
  const panel = document.createElement('div')
  panel.className = 'spa-treatment'
  panel.setAttribute('role', 'region')
  panel.setAttribute('aria-label', t('Spa treatment'))

  // Labels come only from the fixed treatment vocabulary and local translations.
  function choices<T extends string>(label: string, name: string, options: readonly T[]) {
    return `<fieldset><legend>${t(label)}</legend><div class="spa-treatment-choices">${options.map((option, index) =>
      `<label><input type="radio" name="${name}" value="${index}"><span>${t(option)}</span></label>`).join('')}</div></fieldset>`
  }
  panel.innerHTML = `
    <div class="spa-treatment-heading">
      <h2 tabindex="-1">${t('Spa treatment')}</h2>
      <button type="button" data-cancel>${t('Cancel treatment')}</button>
    </div>
    <div class="spa-treatment-body">
      <div class="spa-treatment-setup">
        <div class="spa-treatment-request">
          <div>
            <h3>${t('Guest request')}</h3>
            <dl>
              <div><dt>${t('Area')}</dt><dd>${t(request.area)}</dd></div>
              <div><dt>${t('Pressure')}</dt><dd>${t(request.pressure)}</dd></div>
            </dl>
          </div>
          <div class="spa-treatment-guest" aria-hidden="true"><i></i><i></i><i></i><b></b></div>
        </div>
        <form>
          ${choices('Choose the area', 'area', areas)}
          ${choices('Match the pressure', 'pressure', pressures)}
        </form>
      </div>
      <div class="spa-treatment-work">
        <ol class="spa-treatment-steps" aria-label="${t('Treatment strokes')}">
          ${request.strokes.map(stroke => `<li><span>${t(stroke)}</span></li>`).join('')}
        </ol>
        <p data-hint></p>
        <canvas width="640" height="280" aria-hidden="true"></canvas>
        <div class="spa-treatment-trace-actions">
          <button type="button" data-step></button>
          <p role="status"></p>
        </div>
      </div>
    </div>
    <div class="spa-treatment-footer">
      <button type="button" data-finish>${t('Finish treatment')}</button>
    </div>`

  const heading = panel.querySelector('h2')!
  const form = panel.querySelector('form')!
  const fields = Array.from(form.querySelectorAll('fieldset'))
  const steps = Array.from(panel.querySelectorAll('li'))
  const canvas = panel.querySelector('canvas')!
  const context = canvas.getContext('2d')
  const hint = panel.querySelector<HTMLElement>('[data-hint]')!
  const status = panel.querySelector<HTMLElement>('[role=status]')!
  const advance = panel.querySelector<HTMLButtonElement>('[data-step]')!
  const finish = panel.querySelector<HTMLButtonElement>('[data-finish]')!
  const cancel = panel.querySelector<HTMLButtonElement>('[data-cancel]')!
  let closed = false
  let pointer: { id: number; trace: NonNullable<ReturnType<typeof beginTrace>> } | undefined
  let keyboard: ReturnType<typeof beginTrace>

  const live = () => !closed && panel.isConnected && panel.parentNode === host

  function releasePointer() {
    if (!pointer) return
    const { id } = pointer
    pointer = undefined
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
  }

  function cleanup() {
    if (closed) return
    closed = true
    releasePointer()
    const restoreFocus = panel.contains(document.activeElement)
    panel.remove()
    if (activePanels.get(host) === cleanup) activePanels.delete(host)
    if (restoreFocus && previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
  }

  function cancelTreatment() {
    if (!live()) return
    cleanup()
    onCancel()
  }

  function draw() {
    if (!context) return
    const { width, height } = canvas
    const stroke = treatment.nextStroke
    context.clearRect(0, 0, width, height)
    if (!stroke) {
      context.beginPath()
      context.moveTo(width / 2 - 18, height / 2)
      context.lineTo(width / 2 - 4, height / 2 + 14)
      context.lineTo(width / 2 + 22, height / 2 - 14)
      context.strokeStyle = '#345440'
      context.lineWidth = 7
      context.stroke()
      return
    }
    const guide = guides[stroke]
    const next = (pointer?.trace ?? keyboard)?.next ?? 0
    function line(points: readonly Point[], color: string, weight: number, dashes: number[]) {
      if (!context || points.length < 2) return
      context.beginPath()
      context.moveTo(points[0].x * width, points[0].y * height)
      for (const point of points.slice(1)) context.lineTo(point.x * width, point.y * height)
      context.strokeStyle = color
      context.lineWidth = weight
      context.lineJoin = 'round'
      context.lineCap = 'round'
      context.setLineDash(dashes)
      context.stroke()
      context.setLineDash([])
    }
    line(guide, '#728272', 3, [4, 8])
    line(guide.slice(0, next), '#345440', 5, [])
    for (const [index, point] of guide.entries()) {
      // The last dot of the circle shares its start position.
      if (stroke === 'Circle' && index === guide.length - 1 && next < index) continue
      const current = index === next
      context.beginPath()
      context.arc(point.x * width, point.y * height, current ? 16 : 9, 0, Math.PI * 2)
      context.fillStyle = current ? '#a76b2d' : index < next ? '#345440' : '#fffcf2'
      context.fill()
      context.strokeStyle = '#496050'
      context.lineWidth = 2
      context.stroke()
    }
  }

  function update() {
    const stroke = treatment.nextStroke
    steps.forEach((step, index) => {
      step.toggleAttribute('data-complete', index < treatment.completed)
      if (stroke && index === treatment.completed) step.setAttribute('aria-current', 'step')
      else step.removeAttribute('aria-current')
    })
    for (const field of fields) field.disabled = treatment.completed > 0
    advance.disabled = !treatment.configured || !stroke
    finish.disabled = !treatment.ready
    canvas.toggleAttribute('data-active', treatment.configured && !!stroke)
    advance.textContent = t(stroke === 'Press' ? 'Press the point' : 'Trace the next point')
    advance.hidden = !stroke
    hint.textContent = t(!treatment.configured ? 'Choose an area and pressure to begin.'
      : stroke === 'Press' ? 'Press the brass dot and release without dragging.'
      : stroke ? 'Start at the brass dot and drag along the guide.' : 'All strokes complete.')
    draw()
  }

  function complete(score: number, fromKeyboard: boolean) {
    treatment.recordStroke(score)
    keyboard = undefined
    status.textContent = treatment.ready ? '' : `${t(request.strokes[treatment.completed - 1])} ✓`
    update()
    if (fromKeyboard && treatment.ready) finish.focus()
  }

  function position(event: PointerEvent): Point {
    const rect = canvas.getBoundingClientRect()
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }
  }

  form.addEventListener('change', event => {
    if (!live() || !(event.target instanceof HTMLInputElement)) return
    const index = Number(event.target.value)
    if (event.target.name === 'area' && areas[index]) {
      treatment.chooseArea(areas[index])
      panel.dataset.area = String(index)
    }
    if (event.target.name === 'pressure' && pressures[index]) treatment.choosePressure(pressures[index])
    update()
  })
  canvas.addEventListener('pointerdown', event => {
    const stroke = treatment.nextStroke
    if (!live() || !stroke || !treatment.configured || pointer || event.button !== 0) return
    const trace = beginTrace(stroke, position(event))
    if (!trace) {
      status.textContent = t('Try again from the brass dot.')
      return
    }
    keyboard = undefined
    status.textContent = ''
    canvas.setPointerCapture(event.pointerId)
    pointer = { id: event.pointerId, trace }
    draw()
  })
  canvas.addEventListener('pointermove', event => {
    if (!live() || pointer?.id !== event.pointerId) return
    pointer.trace.move(position(event))
    draw()
  })
  canvas.addEventListener('pointerup', event => {
    if (!live() || pointer?.id !== event.pointerId) return
    pointer.trace.move(position(event))
    const score = pointer.trace.score()
    releasePointer()
    if (score !== undefined) complete(score, false)
    else {
      status.textContent = t('Try again from the brass dot.')
      draw()
    }
  })
  function interrupt(event: PointerEvent) {
    if (pointer?.id !== event.pointerId) return
    releasePointer()
    draw()
  }
  canvas.addEventListener('pointercancel', interrupt)
  canvas.addEventListener('lostpointercapture', interrupt)

  advance.addEventListener('click', () => {
    const stroke = treatment.nextStroke
    if (!live() || !stroke || pointer || !treatment.configured) return
    const points = guides[stroke]
    if (keyboard) keyboard.move(points[keyboard.next])
    else keyboard = beginTrace(stroke, points[0])!
    const score = keyboard.score()
    if (score !== undefined) complete(score, true)
    else {
      status.textContent = t('Point {n} of {total}', { n: keyboard.next, total: points.length })
      draw()
    }
  })
  finish.addEventListener('click', () => {
    if (!live()) return
    const score = treatment.finish()
    if (score === undefined) return
    cleanup()
    onFinish(score)
  })
  cancel.addEventListener('click', cancelTreatment)
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !live()) return
    event.preventDefault()
    event.stopPropagation()
    cancelTreatment()
  })

  activePanels.set(host, cleanup)
  host.append(panel)
  update()
  heading.focus({ preventScroll: true })
  return cleanup
}
