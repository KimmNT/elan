import { bottles, ribbons, type Blend } from '../content/perfume.ts'
import { cards } from '../ui/controls/index.ts'
import { blendText as t } from './blend-i18n.ts'

/** Shared bottle and ribbon selectors for both legacy and ordered blends. */
export function packagingControls(options: {
  bottle?: Blend['bottle']; ribbon?: Blend['ribbon']
  chooseBottle(value: Blend['bottle']): void; chooseRibbon(value: Blend['ribbon']): void
}) {
  return [
    cards({ label: t('bottle'), value: options.bottle ?? '', options: bottles.map(value => ({ value, label: t(value) })),
      change: value => { if (bottles.some(item => item === value)) options.chooseBottle(value as Blend['bottle']) } }),
    cards({ label: t('ribbon'), value: options.ribbon ?? '', options: ribbons.map(value => ({ value, label: t(value) })),
      change: value => { if (ribbons.some(item => item === value)) options.chooseRibbon(value as Blend['ribbon']) } }),
  ]
}
