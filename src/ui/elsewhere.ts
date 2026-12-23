import { t } from '../i18n/index.ts'

const key = 'elan.active'

/**
 * Only one page plays the salon at a time: the salon floor or the town, in one tab or window. Opening either claims
 * the salon; every other page then stops (`onLost` halts its shift and saves) and offers to play there instead,
 * which reloads it from the latest save and claims it back. Two pages running one shift would keep undoing each other.
 */
export function playHere(onLost: () => void): { stillHere(): boolean } {
  const id = Math.random().toString(36).slice(2) + Date.now().toString(36)
  try {
    localStorage.setItem(key, id)
  } catch {
    return { stillHere: () => true }
  }
  /**
   * Whether this page still holds the claim, read straight from storage: another page's claim can land before its
   * storage event reaches this page, and a day must never end here once it has.
   */
  const stillHere = () => {
    try {
      return localStorage.getItem(key) === id
    } catch {
      return true
    }
  }
  // A storage event reaches only the other pages, so this fires when one of them claims the salon.
  const lost = (e: StorageEvent) => {
    if (e.key !== key || e.newValue === id) return
    removeEventListener('storage', lost)
    onLost()
    const box = document.createElement('dialog')
    box.className = 'elsewhere'
    // The salon and the town style dialogs differently; this one keeps a reading width on both.
    box.style.width = 'min(30em, 92vw)'
    box.setAttribute('aria-labelledby', 'elsewhere-title')
    box.innerHTML =
      '<h1 id="elsewhere-title">' + t('élan is open in another tab') + '</h1>' +
      '<p>' + t('Your salon runs in one place at a time. Keep playing there, or play here instead.') + '</p>' +
      '<button class="primary">' + t('Play here') + '</button>'
    box.oncancel = e => e.preventDefault()
    box.querySelector('button')!.onclick = () => location.reload()
    // The page's own shortcuts (Escape for the menu, E to walk in) stay off; the button still takes Enter and Space.
    addEventListener('keydown', e => e.stopPropagation(), true)
    document.body.append(box)
    box.showModal()
  }
  addEventListener('storage', lost)
  return { stillHere }
}
