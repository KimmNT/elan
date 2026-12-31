import { language } from '../i18n/index.ts'
import type { Blend, MixFeedback, Packaging, Pour, SavedMixBlend } from '../content/perfume.ts'

export function mixFeedbackText(feedback: MixFeedback) {
  return blendText(({ perfect: 'feedbackPerfect', ingredient: 'feedbackIngredient', measure: 'feedbackMeasure', order: 'feedbackOrder', packaging: 'feedbackPackaging' } as const)[feedback])
}

export function mixSummary(pours: readonly Pour[]) {
  return pours.map(pour => `${blendText(pour.ingredient)} · ${blendText(pour.drops === 1 ? 'oneDrop' : 'dropCount', { count: pour.drops })}`).join(', ')
}

export function packagingSummary(pack: Packaging) {
  return [blendText('paper') + ' · ' + blendText(pack.paper),
    blendText('decoration') + ' · ' + blendText(pack.decoration)].join(', ')
}

export function mixBlendSummary(blend: SavedMixBlend) {
  return 'paper' in blend ? [mixSummary(blend.pours), packagingSummary(blend)].join(', ') :
    [mixSummary(blend.pours), blendText('bottle') + ' · ' + blendText(blend.bottle),
      blendText('ribbon') + ' · ' + blendText(blend.ribbon)].join(', ')
}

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
  paper: ['Paper', 'Giấy gói'],
  decoration: ['Decoration', 'Trang trí'],
  ivory: ['Ivory', 'Ngà'],
  blush: ['Blush', 'Hồng phấn'],
  kraft: ['Kraft', 'Giấy nâu'],
  bow: ['Bow', 'Nơ'],
  flower: ['Flower', 'Hoa'],
  seal: ['Seal', 'Tem niêm phong'],
  tag: ['Tag', 'Thẻ quà'],
  wrappingHint: ['Choose paper and a decoration, then finish the gift.', 'Chọn giấy gói và đồ trang trí, rồi hoàn tất món quà.'],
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
  finishWrapping: ['Finish wrapping', 'Hoàn tất gói quà'],
  mixing: ['Mix a fragrance', 'Pha nước hoa'],
  mixHint: ['Choose a bottle for each drop. Select the main bottle to pour. You can make any blend.', 'Chọn chai nguyên liệu cho từng giọt. Chọn chai lớn để rót. Bạn có thể pha tùy ý.'],
  held: ['{note}: {count} drops in the dropper', '{note}: {count} giọt trong ống nhỏ'],
  heldOne: ['{note}: 1 drop in the dropper', '{note}: 1 giọt trong ống nhỏ'],
  emptyDropper: ['Dropper empty', 'Ống nhỏ giọt đang trống'],
  stock: ['{count} drops left', 'Còn {count} giọt'],
  stockOne: ['1 drop left', 'Còn 1 giọt'],
  selectBottle: ['Pick up one drop of {note}. {count} drops left.', 'Lấy một giọt {note}. Còn {count} giọt.'],
  selectOneBottle: ['Pick up one drop of {note}. 1 drop left.', 'Lấy một giọt {note}. Còn 1 giọt.'],
  pour: ['Pour into the bottle', 'Rót vào chai'],
  discard: ['Discard drops', 'Bỏ số giọt đang giữ'],
  restartMix: ['Restart mix', 'Pha lại'],
  restartTitle: ['Restart this mix?', 'Pha lại hỗn hợp này?'],
  restartMessage: ['The poured mixture and drops in your dropper will be discarded. Used ingredients are not returned.', 'Hỗn hợp đã rót và các giọt đang giữ sẽ bị bỏ. Nguyên liệu đã dùng không được trả lại.'],
  savedPours: ['Your mixture', 'Hỗn hợp của bạn'],
  noPours: ['Nothing poured yet.', 'Chưa có giọt nào được rót.'],
  mixSaved: ['Poured into the bottle.', 'Đã rót vào chai.'],
  discarded: ['Drops discarded.', 'Đã bỏ số giọt đang giữ.'],
  failedSave: ['Could not save. Please try again.', 'Không thể lưu. Vui lòng thử lại.'],
  wrongBottle: ['Empty the dropper before choosing another ingredient.', 'Hãy rót hoặc bỏ số giọt trước khi chọn nguyên liệu khác.'],
  noStock: ['No more of this ingredient is available.', 'Nguyên liệu này đã hết.'],
  carry: ['Take blend to wrapping', 'Mang hỗn hợp đến bàn gói quà'],
  pourFirst: ['Pour the drops before taking the blend to wrapping.', 'Hãy rót các giọt trước khi mang hỗn hợp đi gói.'],
  feedbackPerfect: ['Exactly the fragrance I imagined!', 'Đúng mùi hương tôi mong muốn!'],
  feedbackIngredient: ['Some of the scents were different from my request.', 'Một vài mùi hương khác với yêu cầu của tôi.'],
  feedbackMeasure: ['The scents were right, but the amounts were different.', 'Các mùi hương đúng, nhưng lượng nguyên liệu chưa đúng.'],
  feedbackOrder: ['The scents and amounts were right, but the order was different.', 'Các mùi hương và lượng đều đúng, nhưng thứ tự chưa đúng.'],
  feedbackPackaging: ['The fragrance was right, but the wrapping was different.', 'Mùi hương đúng, nhưng cách gói quà chưa đúng.'],
} as const

export function blendText(key: keyof typeof words, values: Record<string, string | number> = {}) {
  return words[key][language === 'vi' ? 1 : 0].replace(/\{(\w+)\}/g, (slot, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : slot)
}
