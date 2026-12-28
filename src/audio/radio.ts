/** The existing page player owns playback. Settings can listen while its dialog is open. */
export interface RadioState {
  title: string
  index: number // zero-based position in this place's order
  count: number
  playing: boolean
  enabled: boolean
  video: boolean
}

export interface RadioControls {
  subscribe(listener: (state: RadioState) => void): () => void
  skip(direction: 1 | -1): void
  toggle(): void
}
