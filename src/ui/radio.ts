import { Radio, SkipBack, SkipForward, Play, Pause } from 'lucide'
import type { RadioControls, RadioState } from '../audio/radio.ts'
import { t } from '../i18n/index.ts'
import { button, icon } from './controls/index.ts'

export function radioAvailability(state: RadioState) {
  const transport = state.enabled && !state.video && state.count > 0
  return { transport, skip: transport && state.count > 1 }
}

export function mountRadio(mount: HTMLElement, radio: RadioControls) {
  const card = document.createElement('div')
  card.className = 'radio-card'
  card.setAttribute('role', 'group')
  card.setAttribute('aria-label', t('élan Radio'))

  const artwork = document.createElement('div')
  artwork.className = 'radio-art'
  artwork.append(icon(Radio))

  const details = document.createElement('div')
  details.className = 'radio-details'
  const heading = document.createElement('b')
  heading.className = 'radio-heading'
  heading.textContent = t('élan Radio')
  const title = document.createElement('strong')
  title.className = 'radio-title'
  title.setAttribute('aria-live', 'polite')
  const track = document.createElement('small')
  track.className = 'radio-track'
  track.setAttribute('aria-live', 'polite')
  details.append(heading, title, track)

  function action(label: string, run: () => void, shape: typeof Radio) {
    const control = button('', run, shape)
    control.setAttribute('aria-label', t(label))
    control.title = t(label)
    return control
  }
  const previous = action('Previous track', () => radio.skip(-1), SkipBack)
  const play = action('Play music', () => radio.toggle(), Play)
  play.classList.add('radio-play')
  const next = action('Next track', () => radio.skip(1), SkipForward)
  const actions = document.createElement('div')
  actions.className = 'radio-actions'
  actions.append(previous, play, next)

  const hint = document.createElement('small')
  hint.className = 'radio-hint'
  card.append(artwork, details, actions, hint)
  mount.replaceChildren(card)

  let playing: boolean | undefined
  const unsubscribe = radio.subscribe(state => {
    title.textContent = state.title || t('No tracks available')
    track.textContent = state.count ? t('Track {n} of {total}', { n: state.index + 1, total: state.count }) : ''
    if (state.playing !== playing) {
      playing = state.playing
      const label = t(playing ? 'Pause music' : 'Play music')
      play.replaceChildren(icon(playing ? Pause : Play))
      play.setAttribute('aria-label', label)
      play.title = label
    }
    const availability = radioAvailability(state)
    play.disabled = !availability.transport
    previous.disabled = next.disabled = !availability.skip
    hint.textContent = !state.enabled ? t('Turn on Music to use the radio.') :
      state.video ? t('Select Everyday for radio controls.') : ''
    hint.hidden = !hint.textContent
  })

  // Settings shares dialogs with other panels. Release the subscription on
  // dismissal (including Escape) and when another panel replaces its content.
  const dialog = mount.closest('dialog')
  const observer = new MutationObserver(() => {
    if (dialog && (!dialog.open || !dialog.contains(card))) dispose()
  })
  let disposed = false
  function dispose() {
    if (disposed) return
    disposed = true
    observer.disconnect()
    dialog?.removeEventListener('close', dispose)
    unsubscribe()
  }
  dialog?.addEventListener('close', dispose)
  if (dialog) observer.observe(dialog, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] })
  return dispose
}
