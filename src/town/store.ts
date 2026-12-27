import { shopPanel } from '../ui/shop.ts'
import { translatePage } from '../i18n/index.ts'
import type { StoreVisit } from './visit.ts'
import './store.css'

// The town opens this page in a frame and hands over its own salon, so purchases and the running shift share one save.
const visit = (parent as Window & { elanStore?: StoreVisit }).elanStore
translatePage()
if (!visit) location.replace('./town.html')
else {
  const dialog = document.querySelector('dialog')!
  // Escape closes the dialog; leaving the store either way returns to the street.
  dialog.addEventListener('close', visit.leave)
  shopPanel(visit.game, 'Polish colors', visit.leave, () => {}, undefined, visit.store, visit.check)
}
