import { createElement, Check, ChevronDown, CircleHelp, Minus, Plus, type IconNode } from 'lucide'
import { boundedStep } from './bounds.ts'

let nextId = 0
const id = () => 'elan-control-' + ++nextId

function element<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) {
  const el = document.createElement(tag)
  el.className = cls
  if (text) el.textContent = text
  return el
}

export function icon(shape: IconNode) {
  const svg = createElement(shape)
  svg.setAttribute('aria-hidden', 'true')
  return svg
}

// Listen on a panel for optional effect playback. Continuous inputs signal only on commit.
function feedback(from: HTMLElement) {
  from.dispatchEvent(new CustomEvent('elan:control', { bubbles: true }))
}

export function button(label: string, action: () => void, shape?: IconNode) {
  const el = element('button', 'ec-button')
  el.type = 'button'
  if (shape) el.append(icon(shape))
  el.append(label)
  el.onclick = () => { feedback(el); action() }
  return el
}

type Field<T> = { label: string; value: T; change(value: T): void; disabled?: boolean }
type Choice = { value: string; label: string; icon?: IconNode; disabled?: boolean }
type Choices = Field<string> & { options: Choice[] }

function binary(field: Field<boolean> & { icon?: IconNode }, kind: 'checkbox' | 'switch') {
  const row = element('label', 'ec-binary ec-' + kind)
  const input = element('input', 'ec-input')
  input.type = 'checkbox'
  if (kind === 'switch') input.setAttribute('role', 'switch')
  input.checked = field.value
  input.disabled = !!field.disabled
  input.onchange = () => { feedback(input); field.change(input.checked) }
  const mark = element('span', 'ec-mark')
  if (kind === 'checkbox') mark.append(icon(Check))
  if (field.icon) row.append(icon(field.icon))
  row.append(element('span', '', field.label), input, mark)
  return row
}

export const checkbox = (field: Field<boolean>) => binary(field, 'checkbox')
export const toggle = (field: Field<boolean> & { icon?: IconNode }) => binary(field, 'switch')

export function cards(field: Choices) {
  const group = element('fieldset', 'ec-cards')
  group.disabled = !!field.disabled
  group.append(element('legend', '', field.label))
  const name = id()
  for (const option of field.options) {
    const label = element('label', 'ec-card')
    const input = element('input', 'ec-input')
    input.type = 'radio'
    input.name = name
    input.value = option.value
    input.checked = option.value === field.value
    input.disabled = !!option.disabled
    input.onchange = () => { feedback(input); field.change(input.value) }
    label.append(input)
    if (option.icon) label.append(icon(option.icon))
    label.append(option.label, icon(Check))
    group.append(label)
  }
  return group
}

/** Native focus, type-ahead, arrows and touch picker. CSS enhances the popup where supported. */
export function dropdown(field: Choices) {
  const label = element('label', 'ec-field')
  const wrap = element('span', 'ec-select')
  const select = element('select', '')
  for (const item of field.options) {
    const option = new Option(item.label, item.value)
    option.disabled = !!item.disabled
    select.add(option)
  }
  select.value = field.value
  select.disabled = !!field.disabled
  select.onchange = () => { feedback(select); field.change(select.value) }
  wrap.append(select, icon(ChevronDown))
  label.append(field.label, wrap)
  return label
}

type Numeric = Field<number> & { min: number; max: number; format?(value: number): string }

export function slider(field: Numeric) {
  const row = element('label', 'ec-field ec-slider')
  const input = element('input', '')
  const value = element('span', 'ec-value')
  value.setAttribute('aria-hidden', 'true')
  input.type = 'range'
  input.min = String(field.min)
  input.max = String(field.max)
  input.value = String(field.value)
  input.disabled = !!field.disabled
  function paint() {
    const n = input.valueAsNumber
    value.textContent = field.format?.(n) ?? String(n)
    input.setAttribute('aria-valuetext', value.textContent)
    input.style.setProperty('--fill', 100 * (n - field.min) / (field.max - field.min || 1) + '%')
  }
  input.oninput = () => { paint(); field.change(input.valueAsNumber) }
  input.onchange = () => feedback(input)
  paint()
  row.append(field.label, value, input)
  return row
}

export function stepper(field: Numeric & { less: string; more: string }) {
  const row = element('div', 'ec-field ec-stepper')
  const label = element('span', '', field.label)
  label.id = id()
  const output = element('output', '')
  output.setAttribute('aria-labelledby', label.id)
  let n = boundedStep(field.value, 0, field.min, field.max)
  function step(delta: number) {
    n = boundedStep(n, delta, field.min, field.max)
    render()
    field.change(n)
  }
  const minus = button('', () => step(-1), Minus)
  const plus = button('', () => step(1), Plus)
  minus.setAttribute('aria-label', field.less)
  plus.setAttribute('aria-label', field.more)
  function render() {
    output.value = field.format?.(n) ?? String(n)
    // Keep keyboard focus within the pair on reaching a limit.
    const focused = document.activeElement
    minus.disabled = !!field.disabled || n === field.min
    plus.disabled = !!field.disabled || n === field.max
    if (focused === minus && minus.disabled) plus.focus()
    if (focused === plus && plus.disabled) minus.focus()
  }
  row.append(label, minus, output, plus)
  render()
  return row
}

export function tooltip(label: string, description: string, disabled = false) {
  const wrap = element('span', 'ec-help')
  const hint = element('span', 'ec-tip', description)
  hint.id = id()
  hint.setAttribute('role', 'tooltip')
  hint.hidden = true
  let pinned = false
  let observer: MutationObserver | undefined
  function close() {
    pinned = false
    hint.hidden = true
    document.removeEventListener('keydown', onKeydown, true)
    document.removeEventListener('pointerdown', onPointerdown, true)
    observer?.disconnect()
    observer = undefined
  }
  function onKeydown(e: KeyboardEvent) {
    // The first Escape dismisses help without also cancelling a containing native dialog.
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() }
  }
  function onPointerdown(e: PointerEvent) {
    if (e.target instanceof Node && !wrap.contains(e.target)) close()
  }
  function show() {
    if (trigger.matches(':disabled')) return
    if (hint.hidden) {
      document.addEventListener('keydown', onKeydown, true)
      document.addEventListener('pointerdown', onPointerdown, true)
      observer = new MutationObserver(() => { if (!wrap.isConnected) close() })
      observer.observe(document, { childList: true, subtree: true })
    }
    hint.hidden = false
    hint.style.left = '0'
    const rect = hint.getBoundingClientRect()
    hint.style.left = Math.max(12 - rect.left, Math.min(-rect.width / 2 + trigger.offsetWidth / 2, innerWidth - rect.right - 12)) + 'px'
  }
  const trigger = button('', () => {
    if (pinned) close()
    else { pinned = true; show() }
  }, CircleHelp)
  trigger.disabled = disabled
  trigger.setAttribute('aria-label', label)
  trigger.setAttribute('aria-describedby', hint.id)
  trigger.onfocus = show
  trigger.onblur = close
  wrap.onpointerenter = e => { if (e.pointerType === 'mouse') show() }
  wrap.onpointerleave = () => { if (!pinned && !trigger.matches(':focus-visible')) close() }
  wrap.append(trigger, hint)
  return wrap
}

export function confirmDialog(opts: { title: string; message: string; cancel: string; confirm: string; accept(): void }) {
  const dialog = element('dialog', 'ec-dialog')
  const heading = element('h2', '', opts.title)
  heading.id = id()
  dialog.setAttribute('aria-labelledby', heading.id)
  const message = element('p', '', opts.message)
  message.id = id()
  dialog.setAttribute('aria-describedby', message.id)
  const actions = element('div', 'ec-actions')
  const cancel = button(opts.cancel, () => dialog.close())
  cancel.autofocus = true
  const confirm = button(opts.confirm, () => dialog.close('accept'))
  confirm.classList.add('ec-primary')
  actions.append(cancel, confirm)
  dialog.append(heading, message, actions)
  dialog.onclose = () => {
    dialog.remove()
    if (dialog.returnValue === 'accept') opts.accept()
  }
  document.body.append(dialog)
  dialog.showModal()
}
