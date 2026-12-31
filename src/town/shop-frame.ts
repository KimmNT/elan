export function shopFrameDue(now: number, lastDraw: number, held: boolean, moving: boolean) {
  return !held && (moving || now-lastDraw >= 1000/12)
}

// Refresh shadows at about 30 Hz while the character and camera pass draw each frame.
export function shopShadowDue(now: number, lastShadow: number, dirty: boolean) {
  return dirty || now-lastShadow >= 32
}
