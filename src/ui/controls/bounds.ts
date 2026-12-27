/** Clamp whole units when stepping, including keyboard input at either end. */
export function boundedStep(value: number, delta: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value + delta))
}
