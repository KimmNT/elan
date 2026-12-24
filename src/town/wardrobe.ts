import { dressOwner } from '../ui/wardrobe.ts'
import { translatePage } from '../i18n/index.ts'
import type { HomeVisit } from './visit.ts'
import './home.css'

// The town opens this page in a frame at home, as it opens a store's catalog, and hands over its own salon: the
// wardrobe saves the look into the same save.
const visit = (parent as Window & { elanHome?: HomeVisit }).elanHome
translatePage()
if (!visit) location.replace('./town.html')
else {
  const dialog = document.querySelector('dialog')!
  // Escape, Cancel or Save look return to the room.
  dialog.addEventListener('close', visit.leave)
  dressOwner(dialog, visit.game, () => dialog.close())
}
