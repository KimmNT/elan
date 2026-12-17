/** Decorations for the polish brush handle. The monogram is free; the rest are bought at the Computer. */
export interface Handle { id: string; name: string; price: number; level: number; description: string }

export const handles: Handle[] = [
  { id: 'monogram', name: 'élan monogram', price: 0, level: 1, description: 'The salon’s gold “é” on smoked walnut.' },
  { id: 'bonsai', name: 'Bonsai tree', price: 20, level: 1, description: 'A tiny gold pine with a sweeping trunk.' },
  { id: 'blossom', name: 'Cherry blossom', price: 20, level: 1, description: 'A branch of pink blossoms climbing the handle.' },
  { id: 'cat', name: 'Sleeping cat', price: 25, level: 2, description: 'A curled-up cat, napping just like the salon’s own.' },
  { id: 'moon', name: 'Moon and stars', price: 25, level: 2, description: 'A crescent moon over a scatter of stars.' },
  { id: 'cloud', name: 'Rain cloud', price: 25, level: 2, description: 'A soft cloud with three falling drops, from After the Rain.' },
  { id: 'pearl', name: 'Pearl band', price: 35, level: 3, description: 'A row of pearls set in a brass band.' },
  { id: 'leaf', name: 'Gold leaf', price: 40, level: 3, description: 'Flakes of gold leaf over a deep green lacquer, from Noir.' }
]

export const handle = (id: string) => handles.find(h => h.id === id)
