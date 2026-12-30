import type { Salon } from '../game/salon.ts'
import { canManage, hirePrices } from '../game/team.ts'
import { perfumeIngredients, perfumeBottleSize, perfumeBulkSize, perfumeDeskUpgrade,
  perfumeDeliveryLimit, perfumeLowStock, perfumeSupplyPrice, type PerfumeRole } from '../game/perfume.ts'
import { language } from '../i18n/index.ts'
import { button, confirmDialog, toggle } from '../ui/controls/index.ts'
import { ingredientBottle } from './ingredients-art.ts'
import { cabinetPrice, finishes } from '../game/spa.ts'

const text = (en: string, vi: string) => language === 'vi' ? vi : en
const ingredientNames = {
  bergamot: ['Bergamot', 'Cam bergamot'], pear: ['Pear', 'Lê'],
  rose: ['Rose', 'Hoa hồng'], jasmine: ['Jasmine', 'Hoa nhài'],
  cedar: ['Cedar', 'Gỗ tuyết tùng'], vanilla: ['Vanilla', 'Vani'],
} as const
type Tab = 'storage' | 'team' | 'desks' | 'restock' | 'decor'

/** Mount the perfume shop computer into the supplied host. Returns an idempotent teardown. */
export function perfumeComputer(game: Salon, host: HTMLElement, close: () => void, canAct: () => boolean = () => true) {
  const panel = document.createElement('section')
  panel.className = 'perfume-computer'
  // Town's top-level section and nav rules position floating street panels.
  panel.style.cssText = 'position:relative;inset:auto;transform:none;display:flex;flex-direction:column;width:100%;max-height:calc(min(88dvh, 700px) - 60px);padding:0;box-shadow:none;background:transparent;border-radius:0;overflow:hidden;box-sizing:border-box'
  panel.setAttribute('aria-label', text('Perfume shop computer', 'Máy tính cửa hàng nước hoa'))
  const previous = document.activeElement
  let active: Tab = 'storage', disposed = false, notice = ''
  const heading = document.createElement('h2')
  heading.tabIndex = -1
  heading.textContent = text('Perfume Shop', 'Cửa hàng nước hoa')
  const tabs = document.createElement('nav')
  tabs.setAttribute('aria-label', text('Computer sections', 'Mục máy tính'))
  tabs.style.cssText = 'position:static;inset:auto;transform:none;flex:none;width:100%;max-height:none;padding:0;box-shadow:none;background:transparent;border-radius:0;white-space:normal;display:flex;gap:.4rem;flex-wrap:wrap;margin:.6rem 0;box-sizing:border-box'
  const body = document.createElement('div')
  body.style.cssText = 'overflow:auto;flex:1 1 auto;min-height:0;max-height:50vh;display:grid;gap:.65rem'
  const status = document.createElement('p')
  status.setAttribute('role', 'status')
  status.style.cssText = 'flex:none;margin:.35rem 0'
  const back = button(text('Back to shop', 'Quay lại cửa hàng'), () => { cleanup(); close() })
  back.style.flex = 'none'
  panel.append(heading, tabs, body, status, back); host.append(panel)
  const sections: [Tab,string,string][] = [
    ['storage','Storage','Kho'], ['team','Team','Đội ngũ'], ['desks','Expansion','Mở rộng'],
    ['restock','Restock','Nhập hàng'], ['decor','Décor','Trang trí'],
  ]
  function cleanup() {
    if (disposed) return
    disposed = true; panel.remove()
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
  }
  function action(run: () => boolean) {
    if (disposed || !canAct()) return
    notice = run() ? text('Saved.', 'Đã lưu.') : text('Could not save. Check your coins and try again.', 'Không thể lưu. Hãy kiểm tra số xu và thử lại.')
    render()
  }
  function addButton(parent: HTMLElement, label: string, run: () => void, disabled = false) {
    const control = button(label, run); control.disabled = disabled; parent.append(control); return control
  }
  function render() {
    if (disposed) return
    const shop = game.state.perfume
    tabs.replaceChildren(); body.replaceChildren(); status.textContent = notice; status.hidden = !notice
    if (!shop) { status.hidden = false; status.textContent = text('This shop is not open.', 'Cửa hàng chưa mở.'); return }
    for (const [id,en,vi] of sections) {
      const b = addButton(tabs, text(en,vi), () => { active = id; notice = ''; render() })
      if (id === active) { b.setAttribute('aria-current', 'page'); b.classList.add('ec-primary') }
    }
    const coins = (n: number) => text(`${n} coins`, `${n} xu`)
    if (active === 'storage') {
      const note = document.createElement('p')
      note.textContent = text('Each bottle holds 50 drops. A case has five bottles for the price of four.', 'Mỗi chai có 50 giọt. Một thùng có năm chai với giá của bốn chai.')
      body.append(note)
      for (const id of perfumeIngredients) {
        const row = document.createElement('article')
        row.style.cssText = 'display:flex;align-items:center;gap:.65rem;flex-wrap:wrap;border-bottom:1px solid #d8cbb9;padding:.4rem 0'
        const picture = document.createElement('span'); picture.style.cssText = 'width:42px;flex:none'; picture.innerHTML = ingredientBottle(id, `computer-${id}`)
        picture.querySelector('svg')!.style.cssText = 'display:block;width:42px;height:66px'
        const description = document.createElement('span'); description.style.cssText = 'flex:1;min-width:9rem'
        const name = document.createElement('strong'); name.textContent = text(ingredientNames[id][0], ingredientNames[id][1])
        const count = document.createElement('small'); count.style.display = 'block'
        count.textContent = text(`${shop.units[id]} drops${shop.units[id] <= perfumeLowStock ? ' · Low' : ''}`, `Còn ${shop.units[id]} giọt${shop.units[id] <= perfumeLowStock ? ' · Sắp hết' : ''}`)
        description.append(name,count); row.append(picture,description)
        const single = perfumeSupplyPrice(id), bulk = perfumeSupplyPrice(id,true)
        addButton(row, text(`Bottle · ${coins(single)}`, `Chai · ${coins(single)}`), () => action(() => game.buyPerfumeSupply(id)), game.state.cash < single)
        addButton(row, text(`Case · ${coins(bulk)}`, `Thùng · ${coins(bulk)}`), () => action(() => game.buyPerfumeSupply(id,true)), game.state.cash < bulk)
        body.append(row)
      }
    } else if (active === 'team') {
      const intro = document.createElement('p')
      intro.textContent = text(`Level ${shop.level}. One perfumer can work at each mixing desk.`, `Cấp ${shop.level}. Mỗi bàn pha có thể có một nhân viên pha hương.`)
      body.append(intro)
      if (shop.level < 4) {
        const hint = document.createElement('p')
        hint.textContent = text('Hiring opens at shop level 4.', 'Có thể tuyển nhân viên khi cửa hàng đạt cấp 4.')
        body.append(hint)
      }
      const roles: [PerfumeRole,string,string][] = [['technician','Perfumer','Nhân viên pha hương'],['greeter','Greeter','Nhân viên đón khách'],['cashier','Cashier','Thu ngân'],['cleaner','Cleaner','Nhân viên dọn dẹp']]
      for (const [role,en,vi] of roles) {
        const hired = role === 'technician' ? shop.team.technicians.length >= shop.desks : shop.team[role]
        const price = hirePrices[role === 'technician' ? 'junior' : role]
        const count = role === 'technician' ? ` (${shop.team.technicians.length}/${shop.desks})` : hired ? ' ✓' : ''
        addButton(body, `${text(en,vi)}${count} · ${coins(price)}`, () => action(() => game.hirePerfume(role)), hired || shop.level < 4 || game.state.cash < price)
      }
      if (shop.team.manager) {
        const p = document.createElement('p'); p.textContent = text('Manager mode is on.', 'Chế độ quản lý đang bật.'); body.append(p)
      } else {
        if (shop.orders.some(order => order.stage === 'mixing' || order.stage === 'wrapping')) {
          const hint = document.createElement('p')
          hint.textContent = text('Finish the current manual work before enabling Manager mode.', 'Hoàn tất công việc đang làm trước khi bật chế độ quản lý.')
          body.append(hint)
        }
        addButton(body, text('Enable Manager mode', 'Bật chế độ quản lý'), () => confirmDialog({
          title: text('Enable Manager mode?', 'Bật chế độ quản lý?'),
          message: text('Your team will serve guests automatically. This choice is permanent.', 'Đội ngũ sẽ tự phục vụ khách. Lựa chọn này không thể hoàn tác.'),
          cancel: text('Back', 'Quay lại'), confirm: text('Enable', 'Bật'), accept: () => action(() => game.managePerfume()),
        }), !canManage(shop.team) || shop.orders.some(order => order.stage === 'mixing' || order.stage === 'wrapping'))
      }
    } else if (active === 'desks') {
      const next = perfumeDeskUpgrade(shop.desks)
      const p = document.createElement('p')
      p.textContent = text(`${shop.desks} of 4 mixing desks. The wrapping table is shared.`, `Có ${shop.desks}/4 bàn pha. Bàn gói quà được dùng chung.`)
      body.append(p)
      if (next) {
        const label = text(`Add a desk · level ${next.level} · ${coins(next.price)}`, `Thêm bàn · cấp ${next.level} · ${coins(next.price)}`)
        addButton(body, label, () => action(() => game.buyPerfumeDesk()), shop.level < next.level || game.state.cash < next.price)
      } else {
        const p = document.createElement('p'); p.textContent = text('All four desks are open.', 'Cả bốn bàn đã mở.'); body.append(p)
      }
    } else if (active === 'restock') {
      const p = document.createElement('p')
      p.textContent = text(`Before mixing, staff reorder missing ingredients or those at ${perfumeLowStock} drops or fewer. Each delivery adds a ${perfumeBottleSize}-drop bottle and costs 20% extra.`, `Trước khi pha, nhân viên đặt nguyên liệu còn thiếu hoặc còn không quá ${perfumeLowStock} giọt. Mỗi lần giao thêm một chai ${perfumeBottleSize} giọt và phụ phí 20%.`)
      body.append(p)
      const used = document.createElement('p')
      used.textContent = text(`${shop.restockOrders} of ${perfumeDeliveryLimit(shop)} deliveries today · ${coins(shop.restockSpent)} spent`, `Hôm nay đã giao ${shop.restockOrders}/${perfumeDeliveryLimit(shop)} lần · Đã chi ${coins(shop.restockSpent)}`)
      body.append(used)
      body.append(toggle({ label: text('Auto-restock', 'Tự động nhập hàng'), value: shop.restockOn,
        disabled: !shop.team.manager,
        change: on => action(() => game.setPerfumeRestock(on)) }))
      const note = document.createElement('small')
      note.textContent = shop.team.manager
        ? text(`Cases contain ${perfumeBulkSize} bottles.`, `Mỗi thùng có ${perfumeBulkSize} chai.`)
        : text('Enable Manager mode to change automatic restocking.', 'Bật chế độ quản lý để thay đổi tự động nhập hàng.')
      body.append(note)
    } else {
      const title = document.createElement('p'); title.textContent = text('Room finish', 'Kiểu trang trí'); body.append(title)
      const names = { original: ['Original','Ban đầu'], lagoon: ['Lagoon','Đầm xanh'], honey: ['Honey','Mật ong'] } as const
      for (const finish of finishes) {
        addButton(body, text(names[finish][0], names[finish][1]) + ((shop.finish ?? 'original') === finish ? ' ✓' : ''),
          () => action(() => game.furnishShop('perfume', finish)), (shop.finish ?? 'original') === finish)
      }
      addButton(body, text(`Supply cabinet · ${coins(cabinetPrice)}`, `Tủ nguyên liệu · ${coins(cabinetPrice)}`) + (shop.cabinet ? ' ✓' : ''),
        () => action(() => game.furnishShop('perfume','cabinet')), !!shop.cabinet || game.state.cash < cabinetPrice)
      const cabinet = document.createElement('small')
      cabinet.textContent = text('The cabinet raises the automatic delivery limit from 6 to 8 per day.', 'Tủ tăng giới hạn giao hàng tự động từ 6 lên 8 lần mỗi ngày.')
      body.append(cabinet)
    }
  }
  render(); heading.focus({ preventScroll: true })
  return cleanup
}
