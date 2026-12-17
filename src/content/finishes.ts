export interface FinishOption {
  id: string
  name: string
  price: number
  color: string
  description: string
}

export const walls: FinishOption[] = [
  { id: 'original', name: 'Botanical sage', price: 0, color: '#798568', description: 'The original sage wallpaper with tiny botanical sprigs.' },
  { id: 'blue', name: 'Rainwashed blue', price: 60, color: '#718c9c', description: 'A muted blue wash with a fine linen texture.' },
  { id: 'rose', name: 'Dusty rose', price: 85, color: '#b78482', description: 'A soft rose wash with subtle fabric grain.' },
  { id: 'graphite', name: 'Warm graphite', price: 110, color: '#49464a', description: 'Dark charcoal warmed by the original brass and walnut trim.' },
  { id: 'rgb', name: 'Custom wall paint', price: 180, color: '#ad8b7e', description: 'Mix any RGB color and change your wall shade whenever you like.' }
]

export const floors: FinishOption[] = [
  { id: 'original', name: 'Opening Day parquet', price: 0, color: '#b9835e', description: 'Warm basketweave parquet with an inlaid border.' },
  { id: 'checker', name: 'Café checkerboard', price: 90, color: '#969087', description: 'Alternating ivory and slate tiles with fine grout lines.' },
  { id: 'terrazzo', name: 'Ivory terrazzo', price: 120, color: '#d7c8b2', description: 'Cream stone with scattered rose, sage, and amber chips.' },
  { id: 'walnut', name: 'Smoked walnut', price: 150, color: '#74533f', description: 'Long, staggered walnut planks in a deep brown finish.' }
]
