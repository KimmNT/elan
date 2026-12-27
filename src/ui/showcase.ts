import {
  AudioLines, Flower2, Keyboard, Languages, Leaf, Mouse, Music, PackageOpen,
  RotateCcw, Settings, Shirt, ShoppingBag, Sparkles, type IconNode
} from 'lucide'
import { deliveryPrice, restockLimits, restockSets, stock, supplies } from '../content/recipes.ts'
import { defaultLook } from '../content/wardrobe.ts'
import { vi } from '../i18n/vi.ts'
import { musicSeasonPicker } from './music-season.ts'
import { season } from '../content/salon.ts'
import { button, cards, checkbox, confirmDialog, dropdown, icon, slider, stepper, toggle, tooltip } from './controls'
import type { OwnerPreview } from '../world/owner-preview.ts'

// A disposable session. No game state, preferences, audio player or ownership claim.
const root = document.querySelector('main')!
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let reduced = motion.matches
let vietnamese = navigator.language.startsWith('vi')
let disabled = false
let screen = 0
let portrait: OwnerPreview | undefined
const t = (en: string, vn: string) => vietnamese ? vn : en
const defaults = () => ({
  movement: 'keys', music: true, places: true, effects: false, musicSource: 'piano',
  auto: true, threshold: 2, amount: 'single', limit: '150',
  order: 'name', price: 28, owned: false,
  look: defaultLook('female')
})
let demo = defaults()
const coins = (n: number) => n + t(' coins', ' xu')

function node<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', label = '') {
  const el = document.createElement(tag)
  el.className = cls
  el.textContent = label
  return el
}

function settings(panel: HTMLElement) {
  const movement = cards({
    label: t('Movement', 'Di chuyển'), value: demo.movement,
    options: [
      { value: 'keys', label: 'WASD', icon: Keyboard },
      { value: 'mouse', label: t('Right-click', 'Chuột phải'), icon: Mouse }
    ], change: value => demo.movement = value
  })
  const sound = node('h2', '', t('Sound', 'Âm thanh'))
  sound.append(tooltip(t('About music', 'Về nhạc nền'), t(
    'Piano, place sounds and effects are available from the first click, tap or key.',
    vi['Piano, place sounds and effects are available from the first click, tap or key.']
  )))
  const rows = node('div', 'rows')
  function channel(key: 'music' | 'places' | 'effects', label: string, icon: IconNode) {
    rows.append(toggle({ label, icon, value: demo[key], change: on => demo[key] = on }))
  }
  channel('music', t('Music', 'Nhạc nền'), Music)
  channel('places', t('Place sounds', 'Âm thanh môi trường'), Leaf)
  channel('effects', t('Sound effects', 'Hiệu ứng âm thanh'), AudioLines)
  panel.append(movement, sound, rows)
  panel.append(musicSeasonPicker(text => t(text, vi[text] ?? text), season(Date.now()), demo.musicSource, [],
    value => { demo.musicSource = value }))
}

function restock(panel: HTMLElement) {
  const example = node('p')
  example.setAttribute('role', 'status')
  function updateExample() {
    const polish = stock('velvet')
    const price = deliveryPrice(polish.id, demo.amount === 'case' ? 'case' : 'single')
    const name = t(polish.name, vi[polish.name])
    const size = demo.amount === 'case' ? t('a case of five', 'một thùng 5 lọ') : t('one bottle', 'một lọ')
    const outcome = price > Number(demo.limit)
      ? t('Over the daily limit.', 'Vượt hạn mức mỗi ngày.')
      : t('Within the daily limit.', 'Trong hạn mức mỗi ngày.')
    example.textContent = demo.auto ? t(
      `Below ${sets(demo.threshold)}, order ${size} of ${name} for ${coins(price)} including delivery. ${outcome}`,
      `Khi còn dưới ${sets(demo.threshold)}, đặt ${size} sơn ${name} với giá ${coins(price)} gồm phí giao hàng. ${outcome}`
    ) : t('Automatic restock is off.', 'Đã tắt tự động nhập hàng.')
  }
  const rules = node('fieldset', 'rules')
  rules.disabled = !demo.auto
  panel.append(toggle({
    label: t('Automatic restock', 'Tự động nhập hàng'), value: demo.auto, icon: PackageOpen,
    change(on) { demo.auto = on; rules.disabled = !on; updateExample() }
  }), rules)
  const sets = (n: number) => n + t(n === 1 ? ' set' : ' sets', ' bộ')
  rules.append(
    dropdown({
      label: t('Daily limit', 'Hạn mức mỗi ngày'), value: demo.limit,
      options: restockLimits.map(n => ({ label: coins(n), value: String(n) })),
      change: value => { demo.limit = value; updateExample() }
    }),
    stepper({
      label: t('Order below', 'Đặt khi còn dưới'), value: demo.threshold,
      min: Math.min(...restockSets), max: Math.max(...restockSets),
      less: t('Fewer sets', 'Giảm số bộ'), more: t('More sets', 'Tăng số bộ'), format: sets,
      change: value => { demo.threshold = value; updateExample() }
    }),
    cards({
      label: t('Order size', 'Số lượng đặt'), value: demo.amount,
      options: [{ value: 'single', label: t('One bottle', 'Một lọ') }, { value: 'case', label: t('Case of five', 'Thùng 5 lọ') }],
      change: value => { demo.amount = value; updateExample() }
    })
  )
  panel.append(example)
  updateExample()
}

function shop(panel: HTMLElement) {
  const shelf = node('div', 'shelf')
  shelf.setAttribute('role', 'status')
  const name = (key: string) => vietnamese ? vi[key] ?? key : key
  function filter() {
    const items = supplies.filter(item => item.kind === 'Polish' && item.price <= demo.price &&
      (!demo.owned || !item.price || ['honey','velvet','mist'].includes(item.id)))
    items.sort((a,b) => demo.order === 'name'
      ? name(a.name).localeCompare(name(b.name), document.documentElement.lang) : a.price - b.price)
    shelf.replaceChildren()
    for (const item of items) {
      const swatch = node('span')
      swatch.style.backgroundColor = item.color!
      const tile = node('div')
      tile.append(swatch, name(item.name), node('small', '', item.price ? coins(item.price) : t('Starter', 'Có sẵn')))
      shelf.append(tile)
    }
    if (!items.length) shelf.append(t('No polish matches these filters.', 'Không có sơn phù hợp.'))
  }
  panel.append(
    dropdown({
      label: t('Sort polish by', 'Sắp xếp sơn theo'), value: demo.order,
      options: [{ value: 'name', label: t('Name', 'Tên') }, { value: 'price', label: t('Lowest price', 'Giá thấp nhất') }],
      change(value) { demo.order = value; filter() }
    }),
    slider({
      label: t('Maximum price', 'Giá tối đa'), value: demo.price, min: 0, max: 28, format: coins,
      change(value) { demo.price = value; filter() }
    }),
    checkbox({
      label: t('Owned polish only', 'Chỉ sơn đã mua'), value: demo.owned,
      change(on) { demo.owned = on; filter() }
    }), shelf
  )
  filter()
}

async function wardrobe(panel: HTMLElement) {
  const canvas = node('canvas')
  canvas.setAttribute('aria-label', t('Owner portrait', 'Chân dung chủ tiệm'))
  const mirror = node('div', 'mirror')
  mirror.append(canvas)
  const look = demo.look
  panel.append(mirror, cards({
    label: t('Hairstyle', 'Kiểu tóc'), value: look.hair,
    options: [
      { value: 'bun', label: t('High bun', 'Búi cao') },
      { value: 'bob', label: t('Bob', 'Tóc bob') },
      { value: 'pony', label: t('Ponytail', 'Đuôi ngựa') }
    ],
    change(value) {
      look.hair = value
      portrait?.update(look)
      portrait?.setZoom(value === 'pony' ? 'side' : 'face')
    }
  }), checkbox({
    label: t('Wear a bow', 'Đeo nơ'), value: !!look.head,
    change(on) { look.head = on ? 'bow' : null; portrait?.update(look) }
  }))
  try {
    const { createOwnerPreview } = await import('../world/owner-preview.ts')
    if (!canvas.isConnected) return
    portrait = createOwnerPreview(canvas, look)
    portrait.setZoom(look.hair === 'pony' ? 'side' : 'face')
  } catch {
    mirror.textContent = t('The portrait needs WebGL 2.', 'Chân dung cần WebGL 2.')
  }
}

function show() {
  const panel = node('fieldset', 'example')
  panel.disabled = disabled
  panel.setAttribute('aria-labelledby', 'title')
  const title = node('h1', '', screens()[screen][0])
  title.id = 'title'
  portrait?.dispose()
  portrait = undefined
  root.querySelector('article')!.replaceChildren(title, panel)
  root.querySelectorAll('nav button').forEach((item, i) => item.setAttribute('aria-current', String(i === screen)))
  screens()[screen][2](panel)
}

function screens(): [string, IconNode, (panel: HTMLElement) => void][] {
  return [
    [t('Settings', 'Cài đặt'), Settings, settings],
    [t('Restock', 'Nhập hàng'), PackageOpen, restock],
    [t('Shop filters', 'Bộ lọc'), ShoppingBag, shop],
    [t('Wardrobe', 'Tủ đồ'), Shirt, wardrobe]
  ]
}

function render() {
  document.documentElement.lang = vietnamese ? 'vi' : 'en'
  document.title = 'élan · ' + t('Control preview', 'Xem thử giao diện')
  document.body.dataset.reduceMotion = String(reduced)
  const bar = node('header')
  const logo = node('strong', '', 'élan')
  logo.prepend(icon(Flower2))
  const language = button(t('Tiếng Việt', 'English'), () => {
    vietnamese = !vietnamese
    render()
    root.querySelector<HTMLButtonElement>('header button')!.focus()
  }, Languages)
  language.lang = vietnamese ? 'en' : 'vi'
  bar.append(logo, node('span', 'tag', t('Control preview', 'Xem thử giao diện')), toggle({
    label: t('Reduce motion', 'Giảm chuyển động'), value: reduced, disabled: motion.matches,
    change(on) { reduced = on; document.body.dataset.reduceMotion = String(on) }
  }), language)
  const nav = node('nav')
  for (const [i, [title, shape]] of screens().entries()) {
    nav.append(button(title, () => { screen = i; show() }, shape))
  }
  const reset = button(t('Reset preview', 'Đặt lại bản thử'), () => confirmDialog({
    title: t('Reset the preview?', 'Đặt lại bản thử?'),
    message: t('This restores all four examples. Your salon stays as it is.', 'Cả bốn ví dụ sẽ trở về mặc định. Tiệm của bạn vẫn giữ nguyên.'),
    cancel: t('Cancel', 'Hủy'), confirm: t('Reset', 'Đặt lại'),
    accept() {
      demo = defaults()
      disabled = false
      render()
      root.querySelector<HTMLButtonElement>('footer button')!.focus()
    }
  }), RotateCcw)
  const footer = node('footer')
  footer.append(checkbox({
    label: t('Show disabled', 'Xem khi bị khóa'), value: disabled,
    change(on) { disabled = on; show() }
  }), reset)
  const note = node('aside', '', t('Preview only · Your game stays unchanged', 'Bản xem thử · Trò chơi vẫn giữ nguyên'))
  note.prepend(icon(Sparkles))
  root.replaceChildren(bar, nav, node('article'), footer, note)
  show()
}
motion.onchange = () => { reduced = motion.matches; render() }
render()
