import { Keyboard, Mouse, Music, Leaf, AudioLines } from 'lucide'
import { musicSeasonPicker } from './music-season.ts'
import { mountRadio } from './radio.ts'
import type { RadioControls } from '../audio/radio.ts'
import { soundOptions, type Layer } from '../audio/prefs.ts'
import { shiftLengths, shiftPreference } from '../game/shift-preference.ts'
import { availableSeasons, chooseMusicSource, musicSource } from '../audio/seasonal.ts'
import { languages, language, setLanguage, t } from '../i18n/index.ts'
import { cards, dropdown, toggle, tooltip } from './controls/index.ts'

export const movementKey = 'elan.movement'

/** Game-wide settings shared by the salon and town. */
export type SettingsHost = {
  movement(mouse?: boolean): boolean
  touch: boolean
  town?: boolean
  townDecorations?(): HTMLElement
  musicBox(): boolean
  radio?: RadioControls
  season(): string
  save(): void
}

/** The controls are mounted after the caller inserts this HTML. */
export function settingsBody(host: SettingsHost) {
  return '<div class="settings-body">' +
    (host.touch ? '<p>' + t('On a touch screen, tap the floor to walk there. Tap a label to walk over, then tap it again to use it. The choices below are for a mouse and keyboard.') + '</p>' : '') +
    '<p>' + t('Choose how to walk around the salon. Left-click a nearby guest or object to interact.') + '</p>' +
    (host.town ? '<p>' + t('In town, WASD and right-click both work.') + '</p>' : '') +
    '<div data-settings-movement></div>' +
    '<p class="settings-hint">' + t('Hold a key to walk. Combine two directions to move diagonally.') + ' ' +
      t('Right-click the floor to walk there. Right-click another spot to change course.') + '</p>' +
    '<div class="settings-shift" data-settings-shift></div>' +
    '<p class="settings-hint">' + t('Choose how long 09:00–17:00 lasts. The new speed starts when you resume, without resetting the clock.') + '</p>' +
    '<p class="settings-hint" data-settings-shift-unsaved role="status" hidden></p>' +
    '<h3>' + t('Sound') + ' <span data-settings-help></span></h3>' +
    '<div class="settings-sound" data-settings-sound></div>' +
    (host.musicBox() ? (host.radio ? '<div data-settings-radio></div>' : '') + '<div data-settings-season></div>' :
      '<p class="settings-hint">' + t('The Music box at Décor unlocks élan Radio and music season controls.') + '</p>' +
      (availableSeasons.length ?
      '<div class="settings-music" data-settings-music></div>' +
      '<p class="settings-hint">' + t('Keep the YouTube player visible while its music plays.') + '</p>' :
      '<p class="settings-hint">' + t('Seasonal music is coming later.') + '</p>')) +
    '<p class="settings-hint" data-settings-unsaved role="status" hidden></p>' +
    '<div class="settings-language" data-settings-language></div>' +
    '<p class="settings-hint">' + t('The game reloads in the new language. Your progress is saved first.') + '</p>' +
    '</div>'
}

export function musicChoices(seasons = availableSeasons) {
  return [
    { value: 'piano', label: t('élan piano') },
    ...seasons.map(season => ({ value: season, label: t('{season} · YouTube', { season: t(season) }) })),
  ]
}

export function shiftChoices() {
  return shiftLengths.map(minutes => ({ value: String(minutes), label: t('{n} minutes', { n: minutes }) }))
}

export function bindSettings(root: ParentNode, host: SettingsHost) {
  const body = root.querySelector<HTMLElement>('.settings-body')
  if (!body) return
  if (host.townDecorations) body.prepend(host.townDecorations())
  body.querySelector('[data-settings-movement]')!.replaceChildren(cards({
    label: t('Movement'), value: host.movement() ? 'mouse' : 'keys',
    options: [
      { value: 'keys', label: 'WASD', icon: Keyboard },
      { value: 'mouse', label: t('Right-click to move'), icon: Mouse },
    ],
    change: value => { host.movement(value === 'mouse') },
  }))
  const shiftNote = body.querySelector<HTMLElement>('[data-settings-shift-unsaved]')!
  body.querySelector('[data-settings-shift]')!.replaceChildren(dropdown({
    label: t('Workday length'), value: String(shiftPreference.get()), options: shiftChoices(),
    change(value) {
      const minutes = shiftLengths.find(length => String(length) === value)
      if (minutes === undefined) return
      const saved = shiftPreference.set(minutes)
      shiftNote.textContent = saved ? '' : t('Workday length could only be changed for this page.')
      shiftNote.hidden = saved
    },
  }))
  body.querySelector('[data-settings-help]')!.replaceChildren(tooltip(
    t('About sound'),
    t('Piano, place sounds and effects are available from the first click, tap or key.')
  ))
  const note = body.querySelector<HTMLElement>('[data-settings-unsaved]')!
  const settings = soundOptions.get()
  const sound = body.querySelector('[data-settings-sound]')!
  const layers = [
    { key: 'music', label: 'Music', icon: Music },
    { key: 'places', label: 'Place sounds', icon: Leaf },
    { key: 'effects', label: 'Sound effects', icon: AudioLines },
  ] as const satisfies ReadonlyArray<{ key: Layer; label: string; icon: typeof Music }>
  for (const layer of layers) {
    sound.append(toggle({
      label: t(layer.label), value: settings[layer.key].on, icon: layer.icon,
      change(on) {
        const saved = soundOptions.set(layer.key, on)
        note.textContent = saved ? '' : t('Sound settings could not be saved and will last only on this page.')
        note.hidden = saved
      },
    }))
  }
  function changeMusic(value: string) {
    const saved = chooseMusicSource(value)
    note.textContent = saved ? '' : t('Sound settings could not be saved and will last only on this page.')
    note.hidden = saved
  }
  const radio = body.querySelector<HTMLElement>('[data-settings-radio]')
  if (radio && host.musicBox() && host.radio) mountRadio(radio, host.radio)
  const box = body.querySelector('[data-settings-season]')
  if (box) box.replaceChildren(musicSeasonPicker(t, host.season(), musicSource(true), availableSeasons, changeMusic))
  const source = body.querySelector('[data-settings-music]')
  if (source) source.replaceChildren(dropdown({
    label: t('Music source'), value: musicSource(false), options: musicChoices(), change: changeMusic,
  }))
  const picker = dropdown({
    label: t('Language'), value: language,
    options: languages.map(item => ({ value: item.id, label: item.name })),
    change: value => setLanguage(value as typeof language, () => host.save()),
  })
  picker.querySelectorAll('option').forEach(option => { option.lang = option.value })
  body.querySelector('[data-settings-language]')!.replaceChildren(picker)
}
