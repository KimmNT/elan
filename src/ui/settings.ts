import { languages, language, setLanguage, t } from '../i18n/index.ts'

/** Where the walking choice is kept ('mouse' or 'keys'), read by the salon and set from either page. */
export const movementKey = 'elan.movement'

/**
 * The game's own settings, shared by the salon and the town and opened from the gear button in the top-right corner.
 * Only choices that hold for the whole game belong here; a setting for one store (its staff uniform, its restock
 * rules) lives inside that store instead.
 */
export type SettingsHost = {
  /** Reads the walking setting, or sets it when given (true: right-click the floor, false: WASD). */
  movement(mouse?: boolean): boolean
  /** A touch screen: the walking choices are for a mouse and keyboard. */
  touch: boolean
  /** The town: both ways walk the street, so the choice only changes the salon. */
  town?: boolean
  /** Saves progress before a language change reloads the page. */
  save(): void
}

export function settingsBody(host: SettingsHost) {
  const mouse = host.movement()
  return '<h3 class="setting">' + t('Movement') + '</h3>' +
    (host.touch ? '<p>' + t('On a touch screen, tap the floor to walk there. Tap a label to walk over, then tap it again to use it. The choices below are for a mouse and keyboard.') + '</p>' : '') +
    '<p>' + t('Choose how to walk around the salon. Left-click a nearby guest or object to interact.') + '</p>' +
    (host.town ? '<p>' + t('In town, WASD and right-click both work.') + '</p>' : '') +
    '<div class="choices">' +
    ['WASD', 'Right-click to move'].map((title, i) =>
      '<button class="choice" aria-pressed="' + (mouse === !!i) + '"><span>' + t(title) + '<small>' +
      t(i ? 'Right-click the floor to walk there. Right-click another spot to change course.' : 'Hold a key to walk. Combine two directions to move diagonally.') +
      '</small></span></button>').join('') + '</div>' +
    '<h3 class="setting">' + t('Sound') + '</h3>' +
    '<label class="setting-row"><input type="checkbox" disabled> ' + t('Music and sound effects') + ' <small>' + t('Coming soon') + '</small></label>' +
    '<h3 class="setting">' + t('Language') + '</h3>' +
    '<label class="setting-row language"><select id="language" aria-label="' + t('Language') + '">' +
    languages.map(l => '<option value="' + l.id + '"' + (l.id === language ? ' selected' : '') + ' lang="' + l.id + '">' + l.name + '</option>').join('') +
    '</select> <small>' + t('The game reloads in the new language. Your progress is saved first.') + '</small></label>'
}

/** Wires the choices drawn by settingsBody inside `root`. */
export function bindSettings(root: ParentNode, host: SettingsHost) {
  const choices = [...root.querySelectorAll<HTMLButtonElement>('.choice')]
  choices.forEach((button, i) => {
    button.onclick = () => {
      host.movement(!!i)
      for (const b of choices) b.setAttribute('aria-pressed', String(b === button))
    }
  })
  const picker = root.querySelector<HTMLSelectElement>('#language')
  if (picker) picker.onchange = () => setLanguage(picker.value as typeof language, () => host.save())
}
