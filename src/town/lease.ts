import { language, t } from '../i18n/index.ts'
import { servicePrices } from '../game/spa.ts'
import type { State } from '../game/api.ts'
import type { RentalBusiness, RentalLot } from './layout.ts'
import './lease.css'

type LeaseOptions = {
  state: State
  lot: RentalLot
  confirm: (service: RentalBusiness) => boolean
  close: () => void
}

export function showLease(host: HTMLElement, { state, lot, confirm, close }: LeaseOptions) {
  const text = (en: string, vn: string) => language === 'vi' ? vn : en
  const addresses = {
    shop: text('West of élan', 'Phía tây élan'),
    rentEast: text('East of Fashion', 'Phía đông tiệm thời trang'),
    rentBack: text('Between Gym and Décor', 'Giữa phòng tập và cửa hàng trang trí'),
    rentNorth: text('East of Décor', 'Phía đông cửa hàng trang trí'),
    rentLaneWest: text('West of Home', 'Phía tây nhà bạn'),
  }
  const dialog = document.createElement('dialog')
  dialog.className = 'lease'
  dialog.setAttribute('aria-labelledby', 'lease-title')
  const services = (['perfume', 'spa'] as const).filter(id => !state[id])
  const allManaged = state.team.manager && (!state.spa || state.spa.team.manager) &&
    (!state.perfume || state.perfume.team.manager)
  const names = { spa: t('Massage & Spa'), perfume: t('Perfume Shop') }
  const permits = { spa: state.spaPermit, perfume: state.perfumePermit }
  let selected = services.find(id => permits[id]) ?? services[0]
  let disposed = false
  function cleanup() {
    if (disposed) return
    disposed = true
    dialog.close()
    dialog.remove()
  }
  const dismiss = () => { if (!disposed) { cleanup(); close() } }
  dialog.oncancel = e => { e.preventDefault(); dismiss() }
  const button = (label: string, action: () => void) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    b.onclick = action
    return b
  }
  const cancel = button(text('Back to town', 'Quay lại phố'), dismiss)
  const title = document.createElement('h2')
  title.id = 'lease-title'
  title.textContent = text('Choose a business', 'Chọn loại hình kinh doanh')
  const address = document.createElement('div')
  address.className = 'lease-address'
  address.textContent = addresses[lot]
  const choices = document.createElement('div')
  choices.className = 'lease-options'
  const details = document.createElement('div')
  const actions = document.createElement('div')
  actions.className = 'lease-actions'
  dialog.append(address, title, choices, details, actions)
  actions.append(cancel)
  for (const id of services) {
    const b = button(names[id], () => {
      if (selected === id) return
      selected = id
      render()
    })
    b.dataset.service = id
    choices.append(b)
  }
  function render() {
    if (!selected) {
      title.textContent = t('Shop for rent')
      details.textContent = text('You already own both available businesses.', 'Bạn đã sở hữu cả hai loại cửa hàng hiện có.')
      return
    }
    for (const b of choices.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.service === selected))
    const service = selected
    const { lease, rent } = servicePrices[service]
    const count = service === 'spa' ? state.spaLessons.length : state.perfumeLessons.length
    const requirements: [boolean, string][] = [
      [allManaged, text('Manager mode in every owned store', 'Chế độ quản lý ở mọi cửa hàng đã mở')],
      [count === 3, text('Library lessons', 'Bài học ở Thư viện') + ' · ' + count + '/3'],
      [permits[service], text('City Hall permit', 'Giấy phép từ Tòa thị chính') + ' · ' + names[service]],
      [state.cash >= lease, text('Wallet', 'Ví tiền') + ' · ' + t('{n} coins', { n: state.cash })],
    ]
    const ready = requirements.every(([ok]) => ok)
    const intro = document.createElement('p')
    intro.textContent = service === 'perfume'
      ? text('Mix the requested fragrance drop by drop, then wrap the bottle with your guest’s choice of paper and decoration.', 'Pha từng giọt theo công thức khách yêu cầu, rồi gói chai bằng giấy và món trang trí khách chọn.')
      : text('Match the pressure and strokes your guest requests.', 'Chọn lực và động tác mát-xa theo yêu cầu của khách.')
    const price = document.createElement('strong')
    price.className = 'lease-price'
    price.textContent = text(`${lease} coins upfront · ${rent} per day`, `Trả trước ${lease} xu · ${rent} xu mỗi ngày`)
    const list = document.createElement('ul')
    list.className = 'lease-checks'
    for (const [ok, label] of requirements) {
      const item = document.createElement('li')
      item.className = ok ? 'met' : 'missing'
      item.textContent = (ok ? '✓  ' : '○  ') + label
      list.append(item)
    }
    const note = document.createElement('p')
    note.textContent = text('Serve guests yourself until this shop reaches level 4.', 'Tự phục vụ khách cho đến khi cửa hàng này đạt cấp 4.')
    const consent = document.createElement('label')
    consent.className = 'lease-consent'
    const check = document.createElement('input')
    check.type = 'checkbox'
    check.disabled = !ready
    consent.append(check, text(`Pay ${lease} coins to open ${names[service]}`, `Trả ${lease} xu để mở ${names[service]}`))
    const status = document.createElement('div')
    status.setAttribute('role', 'status')
    const rentButton = button(text('Rent this shop', 'Thuê cửa hàng này'), () => {
      if (!dialog.open || selected !== service || !ready || !check.checked || rentButton.disabled) return
      check.disabled = rentButton.disabled = true
      if (confirm(service)) return cleanup()
      check.checked = check.disabled = false
      status.textContent = text('Could not save this lease. Check the requirements and try again.', 'Không thể lưu hợp đồng thuê. Hãy kiểm tra các điều kiện rồi thử lại.')
    })
    rentButton.className = 'lease-primary'
    rentButton.disabled = true
    check.onchange = () => { rentButton.disabled = !ready || !check.checked }
    details.replaceChildren(intro, price, list, note, consent, status)
    actions.replaceChildren(cancel, rentButton)
  }
  render()
  host.append(dialog)
  dialog.showModal()
  dialog.scrollTop = 0
  return cleanup
}
