import { language } from '../i18n/index.ts'
import type { Blend } from '../content/perfume.ts'

export function blendSummary(blend: Blend) {
  const notes = [blend.top, blend.heart, blend.base].map((note, i) =>
    blendText(note) + ' × ' + blend.drops[i])
  return [...notes, blendText('bottle') + ' · ' + blendText(blend.bottle),
    blendText('ribbon') + ' · ' + blendText(blend.ribbon)].join(', ')
}

const words = {
  bench: ['Perfumer’s bench', 'Bàn pha chế nước hoa'],
  request: ['Guest request', 'Yêu cầu của khách'],
  cancel: ['Cancel', 'Hủy'],
  back: ['Back', 'Quay lại'],
  notes: ['Notes', 'Hương'],
  drops: ['Drops', 'Số giọt'],
  packaging: ['Wrap', 'Gói quà'],
  top: ['Top note', 'Hương đầu'],
  heart: ['Heart note', 'Hương giữa'],
  base: ['Base note', 'Hương cuối'],
  bergamot: ['Bergamot', 'Cam bergamot'],
  pear: ['Pear', 'Lê'],
  rose: ['Rose', 'Hoa hồng'],
  jasmine: ['Jasmine', 'Hoa nhài'],
  cedar: ['Cedar', 'Gỗ tuyết tùng'],
  vanilla: ['Vanilla', 'Vani'],
  bottle: ['Bottle', 'Chai'],
  round: ['Round', 'Tròn'],
  square: ['Square', 'Vuông'],
  ribbon: ['Ribbon', 'Ruy băng'],
  gold: ['Gold', 'Vàng kim'],
  sage: ['Sage', 'Xanh xô thơm'],
  notesHint: ['Pick one scent for each layer.', 'Chọn một mùi cho mỗi tầng hương.'],
  dropsHint: ['Use the pipettes to add one to four drops per layer.', 'Dùng ống nhỏ giọt để thêm từ một đến bốn giọt vào mỗi tầng hương.'],
  packagingHint: ['Choose a bottle and ribbon, then wrap the gift.', 'Chọn chai và ruy băng, rồi gói quà.'],
  measure: ['Measure drops', 'Đong từng giọt'],
  packageBlend: ['Take blend to wrapping', 'Mang đến bàn gói quà'],
  table: ['Gift wrapping', 'Bàn gói quà'],
  add: ['Add one drop of {note}', 'Thêm một giọt {note}'],
  remove: ['Remove one drop of {note}', 'Bớt một giọt {note}'],
  count: ['{note}, {count} of 4 drops', '{note}, {count}/4 giọt'],
  oneDrop: ['1 drop', '1 giọt'],
  dropCount: ['{count} drops', '{count} giọt'],
  wrapGift: ['Wrap gift', 'Gói quà'],
  wrapped: ['Gift wrapped', 'Đã gói quà'],
  finish: ['Finish blend', 'Hoàn tất pha chế'],
} as const

export function blendText(key: keyof typeof words, values: Record<string, string | number> = {}) {
  return words[key][language === 'vi' ? 1 : 0].replace(/\{(\w+)\}/g, (slot, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : slot)
}
