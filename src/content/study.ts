export const lessons = ['area', 'pressure', 'strokes'] as const
export type Lesson = typeof lessons[number]

export const lessonCost = 15
export const passScore = 70
export const permitCost = 100

export function isLesson(value: unknown): value is Lesson {
  return lessons.some(lesson => lesson === value)
}
