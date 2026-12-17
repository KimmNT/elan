import * as T from 'three'
import { floors, walls } from '../content/finishes.ts'
import { alternateFloor, floorFinish, paintedWall, wallpaper } from './textiles.ts'

export function roomFinishes() {
  const originalFloor = floorFinish()
  const floorMaterials = new Map([['original', originalFloor]])
  const botanical = wallpaper()
  const paint = paintedWall()
  const panel = new T.MeshStandardMaterial({ color: 0x566753, roughness: .83 })
  const inset = new T.MeshStandardMaterial({ color: 0x64745c, roughness: .83 })
  const shade = new T.Color()

  return {
    originalFloor,
    botanical,
    panel,
    inset,
    wall(id = 'original', hex?: string) {
      const choice = walls.find(option => option.id === id)
      if (!choice || choice.id === 'original') {
        panel.color.setHex(0x566753)
        inset.color.setHex(0x64745c)
        return botanical
      }
      const color = id === 'rgb' && hex && /^#[a-f0-9]{6}$/i.test(hex) ? hex : choice.color
      shade.setStyle(color)
      paint.color.copy(shade)
      panel.color.copy(shade).multiplyScalar(.70)
      inset.color.copy(shade).multiplyScalar(.80)
      return paint
    },
    floor(id = 'original') {
      const cached = floorMaterials.get(id)
      if (cached) return cached
      const choice = floors.find(option => option.id === id)
      if (!choice) return originalFloor
      const material = alternateFloor(id, choice.color)
      floorMaterials.set(id, material)
      return material
    },
    dispose() {
      for (const material of [botanical, paint, panel, inset, ...floorMaterials.values()]) {
        material.map?.dispose()
        material.map = null
        material.dispose()
      }
    }
  }
}
