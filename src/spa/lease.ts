import { language } from '../i18n/index.ts'
import { spaPrices } from '../game/spa.ts'
import './lease.css'

type LeaseOptions = { cash: number; manager: boolean; lessons: number; permit: boolean; confirm: () => boolean; close: () => void }

/** Opens the first rental offer. The caller owns the purchase and the transition. */
export function showLease(host: HTMLElement, options: LeaseOptions): () => void {
  const vi = language === 'vi'
  const text = (en: string, vn: string) => vi ? vn : en
  const dialog = document.createElement('dialog')
  dialog.className = 'spa-lease'
  dialog.setAttribute('aria-labelledby', 'spa-lease-title')
  const { lease, rent } = spaPrices
  const ready = options.manager && options.lessons >= 3 && options.permit && options.cash >= lease
  const checks: [boolean, string][] = [
    [options.manager, text('Manager mode is on', 'Đã bật chế độ quản lý')],
    [options.lessons >= 3, text(`Library lessons: ${options.lessons} / 3`, `Bài học ở Thư viện: ${options.lessons} / 3`)],
    [options.permit, text('City Hall permit', 'Giấy phép từ Tòa thị chính')],
    [options.cash >= lease, text(`Funds: ${options.cash} / ${lease} coins`, `Tiền hiện có: ${options.cash} / ${lease} xu`)],
  ]
  const heading = document.createElement('h2')
  heading.id = 'spa-lease-title'
  heading.textContent = text('Open Massage & Spa', 'Mở tiệm mát-xa và spa')
  const eyebrow = document.createElement('p')
  eyebrow.className = 'spa-lease-eyebrow'
  eyebrow.textContent = text('SHOP WEST OF ÉLAN', 'CỬA HÀNG PHÍA TÂY ÉLAN')
  const intro = document.createElement('p')
  intro.textContent = text('Your nail team will keep serving guests next door.', 'Đội ngũ làm móng vẫn tiếp tục phục vụ khách ở tiệm bên cạnh.')
  const price = document.createElement('div')
  price.className = 'spa-lease-price'
  price.textContent = text(`${lease} coins upfront  ·  ${rent} coins per day`, `${lease} xu trả trước  ·  ${rent} xu mỗi ngày`)
  const note = document.createElement('p')
  note.textContent = text('You will serve guests yourself until the new store reaches level 4.', 'Bạn sẽ tự phục vụ khách cho đến khi cửa hàng mới đạt cấp 4.')
  const title = document.createElement('h3')
  title.textContent = text('Before you open', 'Trước khi mở cửa')
  const list = document.createElement('ul')
  list.className = 'spa-lease-checks'
  for (const [done, label] of checks) {
    const item = document.createElement('li')
    item.textContent = `${done ? '✓' : '○'}  ${label} — ${done ? text('Complete', 'Đã hoàn thành') : text('Needed', 'Cần hoàn thành')}`
    list.append(item)
  }
  const acknowledgement = document.createElement('label')
  acknowledgement.className = 'spa-lease-consent'
  const checkbox = document.createElement('input')
  checkbox.type = 'checkbox'
  checkbox.disabled = !ready
  acknowledgement.append(checkbox, document.createTextNode(text(`Pay ${lease} coins now and ${rent} coins each night.`, `Trả trước ${lease} xu và trả ${rent} xu mỗi tối.`)))
  const status = document.createElement('p')
  status.className = 'spa-lease-status'
  status.setAttribute('role', 'status')
  const actions = document.createElement('div')
  actions.className = 'spa-lease-actions'
  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.textContent = text('Maybe later', 'Để sau')
  const confirm = document.createElement('button')
  confirm.type = 'button'
  confirm.className = 'spa-lease-primary'
  confirm.textContent = text('Rent this shop', 'Thuê cửa hàng này')
  confirm.disabled = true
  checkbox.onchange = () => { confirm.disabled = !ready || !checkbox.checked }
  let disposed = false
  let committed = false
  const cleanup = () => {
    if (disposed) return
    disposed = true
    if (dialog.open) dialog.close()
    dialog.remove()
  }
  const dismiss = () => { if (!disposed) { cleanup(); options.close() } }
  cancel.onclick = dismiss
  dialog.oncancel = event => { event.preventDefault(); dismiss() }
  confirm.onclick = () => {
    if (disposed || !dialog.open || committed || !ready || !checkbox.checked) return
    committed = true
    confirm.disabled = true
    checkbox.disabled = true
    let success = false
    try { success = options.confirm() } catch { success = false }
    if (success) { cleanup(); return }
    committed = false
    checkbox.checked = false
    checkbox.disabled = false
    status.textContent = text('Could not save this lease. Check the requirements and try again.', 'Không thể lưu hợp đồng thuê. Hãy kiểm tra các điều kiện rồi thử lại.')
  }
  actions.append(cancel, confirm)
  dialog.append(eyebrow, heading, intro, price, note, title, list, acknowledgement, status, actions)
  host.append(dialog)
  dialog.showModal()
  cancel.focus()
  return cleanup
}
