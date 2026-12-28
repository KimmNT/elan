import { language } from '../i18n/index.ts'
import { studyVi } from '../i18n/study.ts'

const vi: Record<string, string> = {
  'Spa treatment': 'Liệu trình spa',
  'Guest request': 'Yêu cầu của khách',
  'Area': 'Vùng massage',
  'Cancel treatment': 'Hủy liệu trình',
  'Finish treatment': 'Hoàn tất liệu trình',
  'Treatment strokes': 'Các động tác massage',
  'Choose an area and pressure to begin.': 'Chọn vùng massage và lực để bắt đầu.',
  'Start at the brass dot and drag along the guide.': 'Bắt đầu ở chấm màu đồng và kéo theo đường hướng dẫn.',
  'Press the brass dot and release without dragging.': 'Nhấn chấm màu đồng rồi thả ra, giữ nguyên vị trí.',
  'Trace the next point': 'Đi theo điểm tiếp theo',
  'Press the point': 'Nhấn vào điểm',
  'Point {n} of {total}': 'Điểm {n}/{total}',
  'Try again from the brass dot.': 'Thử lại từ chấm màu đồng.',
  'All strokes complete.': 'Đã hoàn thành tất cả động tác.',
}

export function treatmentText(key: string, values: Record<string, number> = {}) {
  const text = language === 'vi' ? vi[key] ?? studyVi[key] ?? key : key
  return text.replace(/\{(\w+)\}/g, (slot, name: string) => name in values ? String(values[name]) : slot)
}
