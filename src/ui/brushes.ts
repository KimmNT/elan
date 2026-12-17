/**
 * The polish brush the owner paints with, in local units: the bristles point up from (0, 0) and the
 * handle runs down to y = 190. Each handle decoration has its own lacquer and a small motif below the collar.
 */
const lacquer: Record<string, [string, string, string]> = {
  monogram: ['#211c1a', '#72665d', '#302521'],
  bonsai: ['#1f2420', '#5f6b5a', '#262b25'],
  blossom: ['#3b2329', '#8a6068', '#45272f'],
  cat: ['#2b201b', '#7d6555', '#33261f'],
  moon: ['#191c30', '#535a82', '#1f2338'],
  cloud: ['#26303b', '#6e8396', '#2c3743'],
  pearl: ['#2a211c', '#7a6a5c', '#30261f'],
  leaf: ['#13261f', '#3f6b57', '#173027']
}
const gold = '#f3d79a'

function motif(ctx: CanvasRenderingContext2D, id: string, trim: CanvasGradient) {
  ctx.fillStyle = trim
  ctx.strokeStyle = gold
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const dot = (x: number, y: number, r: number, color: string | CanvasGradient = trim) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  switch (id) {
    case 'bonsai': {
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(-2, 176)
      ctx.bezierCurveTo(-8, 160, 8, 150, 0, 132)
      ctx.moveTo(1, 150)
      ctx.quadraticCurveTo(8, 146, 10, 140)
      ctx.stroke()
      for (const [x, y, r] of [[-6, 128, 7], [3, 122, 8], [9, 136, 5], [-9, 140, 5]]) dot(x, y, r, '#9fbf8a')
      dot(-2, 178, 6, gold)
      break
    }
    case 'blossom': {
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(-10, 182)
      ctx.quadraticCurveTo(6, 150, -4, 104)
      ctx.stroke()
      for (const [x, y] of [[-6, 112], [6, 130], [-8, 148], [5, 166]]) {
        for (let i = 0; i < 5; i++) {
          const a = i * Math.PI * .4
          dot(x + Math.cos(a) * 3.4, y + Math.sin(a) * 3.4, 2.8, '#f4b6c2')
        }
        dot(x, y, 1.6, gold)
      }
      break
    }
    case 'cat': {
      ctx.fillStyle = '#f2e2c8'
      ctx.beginPath()
      ctx.ellipse(0, 150, 13, 9, 0, 0, Math.PI * 2)
      ctx.fill()
      dot(-8, 142, 6.5, '#f2e2c8')
      ctx.beginPath()
      ctx.moveTo(-13, 139)
      ctx.lineTo(-12, 131)
      ctx.lineTo(-8, 137)
      ctx.moveTo(-6, 137)
      ctx.lineTo(-3, 131)
      ctx.lineTo(-2, 139)
      ctx.fill()
      ctx.strokeStyle = '#f2e2c8'
      ctx.lineWidth = 3.4
      ctx.beginPath()
      ctx.moveTo(12, 152)
      ctx.quadraticCurveTo(16, 166, 0, 162)
      ctx.stroke()
      ctx.strokeStyle = '#5d4a40'
      ctx.lineWidth = 1
      for (const x of [-10.5, -6]) {
        ctx.beginPath()
        ctx.arc(x, 142, 1.5, .2, Math.PI - .2)
        ctx.stroke()
      }
      break
    }
    case 'moon': {
      ctx.fillStyle = gold
      ctx.beginPath()
      ctx.arc(0, 130, 11, 0, Math.PI * 2)
      ctx.arc(5, 126, 9.5, 0, Math.PI * 2, true)
      ctx.fill('evenodd')
      const star = (x: number, y: number, r: number) => {
        ctx.beginPath()
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 5
          const d = i % 2 ? r * .45 : r
          ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
        }
        ctx.fill()
      }
      for (const [x, y, r] of [[8, 150, 4], [-7, 158, 3], [6, 170, 3.4], [-4, 178, 2.4], [10, 112, 2.6]]) star(x, y, r)
      break
    }
    case 'cloud': {
      for (const [x, y, r] of [[-7, 132, 7], [2, 126, 9], [9, 134, 6], [0, 136, 7]]) dot(x, y, r, '#e8eef3')
      ctx.fillStyle = '#9cc4e4'
      for (const [x, y] of [[-6, 156], [4, 164], [-2, 176]]) {
        ctx.beginPath()
        ctx.moveTo(x, y - 6)
        ctx.quadraticCurveTo(x + 4, y + 1, x, y + 3)
        ctx.quadraticCurveTo(x - 4, y + 1, x, y - 6)
        ctx.fill()
      }
      break
    }
    case 'pearl': {
      ctx.fillStyle = trim
      ctx.fillRect(-18, 122, 36, 22)
      for (const x of [-12, -4, 4, 12]) {
        const shine = ctx.createRadialGradient(x - 1.5, 131, .5, x, 133, 5)
        shine.addColorStop(0, '#ffffff')
        shine.addColorStop(.6, '#f1e6da')
        shine.addColorStop(1, '#bfae9e')
        dot(x, 133, 4.4, shine)
      }
      dot(0, 165, 5, '#f1e6da')
      break
    }
    case 'leaf': {
      const flakes = [[-9, 110, 5], [6, 121, 7], [-4, 138, 6], [10, 152, 4], [-11, 160, 5], [3, 172, 6], [-6, 182, 3]]
      for (const [x, y, s] of flakes) {
        ctx.fillStyle = trim
        ctx.beginPath()
        ctx.moveTo(x - s, y)
        ctx.lineTo(x - s * .2, y - s * .8)
        ctx.lineTo(x + s, y - s * .2)
        ctx.lineTo(x + s * .3, y + s * .7)
        ctx.closePath()
        ctx.fill()
      }
      break
    }
    default:
      ctx.textAlign = 'center'
      ctx.font = 'italic 24px Georgia'
      ctx.fillText('é', 0, 129)
  }
}

export function drawBrush(ctx: CanvasRenderingContext2D, handle: string, polish: string) {
  const [dark, light, edge] = lacquer[handle] ?? lacquer.monogram
  const body = ctx.createLinearGradient(-18, 0, 18, 0)
  body.addColorStop(0, dark)
  body.addColorStop(.6, light)
  body.addColorStop(1, edge)
  ctx.fillStyle = body
  ctx.shadowColor = '#2917245a'
  ctx.shadowBlur = 9
  ctx.shadowOffsetX = 5
  ctx.fillRect(-6, 18, 12, 67)
  ctx.beginPath()
  ctx.roundRect(-18, 65, 36, 125, 9)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  const trim = ctx.createLinearGradient(-18, 0, 18, 0)
  trim.addColorStop(0, '#986539')
  trim.addColorStop(.34, '#ffe8b0')
  trim.addColorStop(.65, '#c68f52')
  trim.addColorStop(1, '#774d30')
  ctx.fillStyle = trim
  ctx.fillRect(-18, 78, 36, 8)
  ctx.fillRect(-18, 89, 36, 2)
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(-18, 65, 36, 125, 9)
  ctx.clip()
  motif(ctx, handle, trim)
  ctx.restore()
  ctx.fillStyle = polish
  ctx.fill(new Path2D('M-16 0 Q0 -6 16 0 L6 32 H-6Z'))
  ctx.strokeStyle = '#33131955'
  ctx.lineWidth = 1
  for (let j = -14; j < 16; j += 3) {
    ctx.beginPath()
    ctx.moveTo(j, 2)
    ctx.lineTo(j * .35, 31)
    ctx.stroke()
  }
}

/** A brush picture for shop cards and buttons. */
export function brushPicture(handle: string, polish = '#e96f91', width = 64) {
  const canvas = document.createElement('canvas')
  const scale = width / 64
  canvas.width = width
  canvas.height = Math.round(212 * scale)
  const ctx = canvas.getContext('2d')!
  ctx.scale(scale, scale)
  ctx.translate(28, 10)
  drawBrush(ctx, handle, polish)
  return canvas
}
