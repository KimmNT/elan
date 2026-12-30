import { bases, hearts, perfumeLessons, requestFor, tops, type Blend, type Formula, type PerfumeLesson } from '../content/perfume.ts'
import { perfumeIllustration } from './blend-art.ts'
import { createBlendBench, layers } from './blend-bench.ts'
import { blendText as t } from './blend-i18n.ts'
import { packagingControls } from './blend-wrap.ts'
import './blend.css'

const mounted = new WeakMap<HTMLElement, () => void>()
let nextBench = 0

const notesByLayer = { top: tops, heart: hearts, base: bases }
const stageHints = { notes: 'notesHint', drops: 'dropsHint', packaging: 'packagingHint' } as const
const pipette = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <path d="m14 4 6 6m-3-9a3 3 0 0 1 4 4l-4 4-3-3zm-3 5-8 8-1 5 5-1 8-8M3 21l2-2"/>
</svg>`

/** Mounts the workshop for one appointment. Teardown is silent and safe to call again. */
export function startBlend(host: HTMLElement, onFinish: (blend: Blend) => void, onCancel: () => void,
  guestId: number, onMeasure: (formula: Formula) => void, formula?: Formula): () => void {
  mounted.get(host)?.()
  const doc = host.ownerDocument
  const previousFocus = doc.activeElement
  const bench = createBlendBench(formula)
  const request = requestFor(guestId)
  const id = `perfume-bench-${++nextBench}`
  const panel = doc.createElement('div')
  panel.className = 'perfume-blend'
  panel.setAttribute('role', 'region')
  panel.setAttribute('aria-labelledby', id + '-title')
  panel.innerHTML = `
    <div class="blend-heading">
      <h2 id="${id}-title" tabindex="-1">${t(formula ? 'table' : 'bench')}</h2>
      <button type="button" data-cancel>${t('cancel')}</button>
    </div>
    <div class="blend-layout">
      <div class="blend-reference">
        <div class="blend-request">
          <h3>${t('request')}</h3>
          <dl>
            ${layers.map((layer, index) => `<div>
              <dt>${t(layer)}</dt>
              <dd>${t(request[layer])} <span>${request.drops[index] === 1 ? t('oneDrop') : t('dropCount', { count: request.drops[index] })}</span></dd>
            </div>`).join('')}
            <div class="blend-request-pack">
              <dt>${t('bottle')}</dt><dd>${t(request.bottle)}</dd>
              <dt>${t('ribbon')}</dt><dd>${t(request.ribbon)}</dd>
            </div>
          </dl>
        </div>
        <div class="blend-illustration" aria-hidden="true"></div>
      </div>
      <div class="blend-work">
        <ol class="blend-progress">
          ${perfumeLessons.map(stage => `<li>${t(stage)}</li>`).join('')}
        </ol>
        <p class="blend-hint" tabindex="-1"></p>
        <div class="blend-tools"></div>
        <p class="blend-status" role="status"></p>
        <div class="blend-actions">
          <button type="button" data-back>${t('back')}</button>
          <button type="button" data-wrap>${t('wrapGift')}</button>
          <button type="button" data-primary></button>
        </div>
      </div>
    </div>`

  const find = <T extends HTMLElement = HTMLElement>(selector: string) => panel.querySelector<T>(selector)!
  const heading = find('h2')
  const hint = find('.blend-hint')
  const tools = find('.blend-tools')
  const art = find('.blend-illustration')
  const status = find('.blend-status')
  const steps = Array.from(panel.querySelectorAll('.blend-progress li'))
  const back = find<HTMLButtonElement>('[data-back]')
  const wrap = find<HTMLButtonElement>('[data-wrap]')
  const primary = find<HTMLButtonElement>('[data-primary]')
  const cancel = find('[data-cancel]')
  let closed = false
  let stepRefresh: () => void = () => {}

  const live = () => !closed && panel.isConnected && panel.parentNode === host

  function cleanup() {
    if (closed) return
    closed = true
    const restore = panel.contains(doc.activeElement)
    panel.remove()
    if (mounted.get(host) === cleanup) mounted.delete(host)
    if (restore && previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
  }

  function cancelBlend() {
    if (!live()) return
    cleanup()
    onCancel()
  }

  function draw() {
    const { stage, packaging, notes, drops } = bench
    const stageIndex = perfumeLessons.indexOf(stage)
    steps.forEach((step, index) => {
      step.toggleAttribute('data-complete', index < stageIndex)
      if (index === stageIndex) step.setAttribute('aria-current', 'step')
      else step.removeAttribute('aria-current')
    })
    back.hidden = stage !== 'drops'
    wrap.hidden = stage !== 'packaging'
    wrap.setAttribute('aria-disabled', String(!packaging.bottle || !packaging.ribbon || packaging.wrapped))
    primary.textContent = t(stage === 'notes' ? 'measure' : stage === 'drops' ? 'packageBlend' : 'finish')
    primary.disabled = stage === 'packaging' ? !packaging.wrapped : !bench.canContinue
    art.innerHTML = perfumeIllustration(id, { stage, notes, drops, ...packaging })
    stepRefresh()
  }

  function choices<K extends keyof Pick<Blend, 'top' | 'heart' | 'base' | 'bottle' | 'ribbon'>>(
    kind: K, options: readonly Blend[K][], selected: Blend[K] | undefined, choose: (choice: Blend[K]) => void,
  ) {
    const field = doc.createElement('fieldset')
    const legend = doc.createElement('legend')
    legend.textContent = t(kind)
    const row = doc.createElement('div')
    row.className = 'blend-options'
    for (const option of options) {
      const label = doc.createElement('label')
      const input = doc.createElement('input')
      input.type = 'radio'
      input.name = id + '-' + kind
      input.checked = option === selected
      input.addEventListener('change', () => {
        if (!live() || !input.checked) return
        choose(option)
        status.textContent = ''
        draw()
      })
      const face = doc.createElement('span')
      face.dataset.option = option
      face.textContent = t(option)
      label.append(input, face)
      row.append(label)
    }
    field.append(legend, row)
    return field
  }

  function showPipettes() {
    const notes = bench.notes
    const refresh = layers.map((layer, index) => {
      const note = notes[layer]!
      const row = doc.createElement('div')
      row.className = 'blend-pipette'
      row.dataset.note = note
      row.innerHTML = `
        <div class="blend-measure"><span>${t(note)}</span><span class="blend-ticks" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>
        <button type="button" class="blend-minus" aria-label="${t('remove', { note: t(note) })}">−</button>
        <span class="blend-count" aria-hidden="true"></span>
        <button type="button" class="blend-plus" aria-label="${t('add', { note: t(note) })}">${pipette}<span>+</span></button>`
      const count = row.querySelector('.blend-count')!
      const ticks = Array.from(row.querySelectorAll('i'))
      const [remove, add] = Array.from(row.querySelectorAll('button'))
      function adjust(change: 'add' | 'remove') {
        if (!live() || bench.stage !== 'drops') return
        const changed = change === 'add' ? bench.addDrop(layer) : bench.removeDrop(layer)
        if (!changed) return
        status.textContent = t('count', { note: t(note), count: bench.drops[index] })
        draw()
      }
      remove.onclick = () => adjust('remove')
      add.onclick = () => adjust('add')
      tools.append(row)
      return () => {
        const value = bench.drops[index]
        count.textContent = String(value)
        ticks.forEach((tick, position) => tick.toggleAttribute('data-filled', position < value))
        remove.setAttribute('aria-disabled', String(value === 0))
        add.setAttribute('aria-disabled', String(value === 4))
      }
    })
    stepRefresh = () => { for (const update of refresh) update() }
  }

  function show(stage: PerfumeLesson, moveFocus: boolean) {
    panel.dataset.stage = stage
    tools.replaceChildren()
    status.textContent = ''
    hint.textContent = t(stageHints[stage])
    stepRefresh = () => {}
    if (stage === 'notes') {
      for (const layer of layers) {
        tools.append(choices(layer, notesByLayer[layer], bench.notes[layer], value => bench.chooseNote(layer, value)))
      }
    } else if (stage === 'drops') {
      showPipettes()
    } else {
      tools.append(...packagingControls({ ...bench.packaging, chooseBottle: value => { bench.chooseBottle(value); draw() },
        chooseRibbon: value => { bench.chooseRibbon(value); draw() } }))
    }
    draw()
    if (moveFocus) hint.focus()
  }

  primary.onclick = () => {
    if (!live()) return
    if (bench.stage === 'drops' && bench.canContinue) {
      const { top, heart, base } = bench.notes
      if (!top || !heart || !base) return
      cleanup()
      onMeasure({ top, heart, base, drops: [...bench.drops] })
    } else if (bench.stage !== 'packaging') {
      if (bench.next()) show(bench.stage, true)
    } else {
      const blend = bench.finish()
      if (!blend) return
      cleanup()
      onFinish(blend)
    }
  }
  wrap.onclick = () => {
    if (!live() || !bench.wrap()) return
    status.textContent = t('wrapped')
    draw()
  }
  back.onclick = () => {
    if (live() && bench.back()) show(bench.stage, true)
  }
  cancel.onclick = cancelBlend
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !live()) return
    event.preventDefault()
    event.stopPropagation()
    cancelBlend()
  })

  mounted.set(host, cleanup)
  host.append(panel)
  show(bench.stage, false)
  heading.focus({ preventScroll: true })
  return cleanup
}
