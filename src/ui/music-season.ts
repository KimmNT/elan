import { CalendarDays, CloudRain, Ghost, Radio, TreePine } from 'lucide'
import { cards } from './controls/index.ts'

type Translate = (label: string) => string

export function musicSeasons(t: Translate) {
  return [
    { value: 'auto', label: t('Automatic'), icon: CalendarDays },
    { value: 'piano', label: t('Everyday'), icon: Radio },
    { value: 'Christmas', label: t('Christmas'), icon: TreePine },
    { value: 'Halloween', label: t('Halloween'), icon: Ghost },
    { value: 'Rainy season', label: t('Rainy season'), icon: CloudRain },
  ]
}

/** The calendar is a read-only label here. Only the music preference can change. */
export function musicSeasonPicker(t: Translate, gameSeason: string, source: string, available: string[], change: (value: string) => void) {
  const box = document.createElement('div')
  box.className = 'music-season'
  const calendar = document.createElement('span')
  calendar.textContent = t('In town') + ' · ' + t(gameSeason)
  const detail = document.createElement('p')
  detail.className = 'settings-hint'
  detail.role = 'status'
  function describe(value: string) {
    const season = value === 'auto' ? gameSeason : value
    detail.textContent = value === 'piano' ? t('Everyday plays élan Radio all year.')
      : (value === 'auto' ? t('Automatic follows the town calendar.') : t('Only the music changes.')) + ' ' +
        (available.includes(season) ? t('Keep the YouTube player visible while its music plays.')
          : t('élan Radio plays until this playlist is ready.'))
  }
  const picker = cards({
    label: t('Music season'), value: source, options: musicSeasons(t),
    change(value) { describe(value); change(value) },
  })
  picker.querySelector('legend')!.append(calendar)
  describe(source)
  box.append(picker, detail)
  return box
}
