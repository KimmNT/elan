import { t } from '../../i18n/index.ts'
import { dropdown } from '../../ui/controls/index.ts'
import { looks, townLook, type TownLook } from './calendar.ts'

/** Session-only. Neither the salon save nor the music preference is touched. */
export function townDecorations(apply: (look: TownLook) => void) {
  let preview: TownLook | undefined
  let timer: number
  let calendar: HTMLOptionElement | undefined

  function refresh() {
    clearTimeout(timer)
    const now = Date.now(), today = townLook(now)
    if (calendar) calendar.text = t('Calendar · {look}', { look: t(today) })
    apply(preview ?? today)
    timer = window.setTimeout(refresh, 86400000 - now % 86400000)
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh()
  })
  return {
    refresh,
    control() {
      const section = document.createElement('div')
      const picker = dropdown({
        label: t('Town decorations'),
        value: preview ?? 'calendar',
        options: [
          { value: 'calendar', label: t('Calendar · {look}', { look: t(townLook(Date.now())) }) },
          ...looks.map(value => ({ value, label: t(value) })),
        ],
        change(value) {
          preview = looks.find(look => look === value)
          refresh()
        },
      })
      calendar = picker.querySelector('option')!
      const hint = document.createElement('p')
      hint.className = 'settings-hint'
      hint.textContent = t('Preview for this visit. Music and orders stay the same.')
      section.append(picker, hint)
      return section
    },
  }
}
