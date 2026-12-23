import { dressOwner } from '../ui/wardrobe.ts'
import { reportBody } from '../ui/report.ts'
import { symbol } from '../ui/pictures.ts'
import { t, translatePage } from '../i18n/index.ts'
import type { HomeVisit } from './visit.ts'
import './home.css'

// The town opens this page in a frame at home, as it opens a store's catalog, and hands over its own salon: the
// wardrobe saves the look into the same save, and last night's report reads from it.
const visit = (parent as Window & { elanHome?: HomeVisit }).elanHome
translatePage()
if (!visit) location.replace('./town.html')
else {
  const dialog = document.querySelector('dialog')!
  // Escape, Cancel, Save look or Back all return to the room.
  dialog.addEventListener('close', visit.leave)
  const r = visit.game.state.report
  if (visit.show === 'yesterday' && r) {
    visit.game.readReport()
    dialog.className = 'receipt'
    dialog.innerHTML = '<div class="label">' + t('Day {n}', { n: r.day }) + '</div><h1 id="title">' + t('Yesterday at élan') + '</h1>' +
      reportBody(r) + '<div class="actions"></div>'
    const back = document.createElement('button')
    back.className = 'primary'
    back.append(symbol('Back to salon'), t('Back to the room'))
    back.onclick = () => dialog.close()
    dialog.querySelector('.actions')!.append(back)
    dialog.showModal()
  } else dressOwner(dialog, visit.game, () => dialog.close())
}
