import type { Decor } from './decor.ts'

const colors = ['#ed5e80', '#f9c04e', '#72bcae', '#b38acc', '#ef9d70', '#5ba5c7']
const cream = '#fff0d2'

export function birthday(d: Decor) {
  function bunting(y: number, z: number, width: number) {
    const curve = (t: number) => y - .32 * Math.sin(Math.PI * t)
    d.line(Array.from({ length: 11 }, (_, i) => [width * (i / 10 - .5), curve(i / 10), z]), '#784960', .017)
    for (let i = 0; i < 12; i++) {
      const t = (i + .5) / 12, x = width * (t - .5), height = curve(t)
      d.shape([[-.15, 0], [.15, 0], [0, -.32]], colors[i % colors.length], x, height, z + .025, 1, -.2 * Math.cos(Math.PI * t))
      d.ball(x, height - .05, z + .045, .10, cream, .013, .01)
    }
  }
  bunting(5.38, 1.02, 5.12)
  bunting(2.25, 1.48, 4.62)

  // Balloon strings are tied beside the doorway. The bunches sit above head height.
  for (const side of [-1, 1]) {
    const anchor = side * 2.15
    d.disk(anchor, .19, .82, .15, .38, '#b68b66', .19)
    const balloons = [
      [1.77, 2.82, 1.40, .28, 0],
      [2.13, 3.25, 1.38, .31, 1],
      [2.49, 2.90, 1.43, .28, 3],
      [1.92, 2.42, 1.51, .22, 2],
      [2.43, 2.47, 1.53, .23, 4],
    ]
    for (const [px, y, z, r, index] of balloons) {
      const x = side * px, color = colors[(index + (side > 0 ? 2 : 0)) % colors.length]
      d.ball(x, y, z, r, color, r * 1.25, r * .95, .13 * side)
      d.ball(x, y - r * 1.18, z, .026, color, .043, .025)
      d.ball(x - .085, y + r * .4, z + r * .82, r * .20, '#fff3dc', r * .13, .018, .23)
      d.line([[x, y - r * 1.2, z], [x - side * .06, y - .55, z - .06], [anchor + side * .045, .78, .88], [anchor, .38, .82]], '#987784', .008)
    }
    // Floral window boxes around the sign, using the celebration palette.
    d.box(side * 1.82, 3.19, .61, 1.20, .28, .42, '#476b53')
    for (let i = 0; i < 6; i++) {
      const x = side * (1.37 + .18 * i)
      d.ball(x, 3.40, .68, .13, colors[(i + (side > 0 ? 2 : 0)) % colors.length], .115, .13)
      d.ball(x, 3.42, .57, .10, '#60845c')
    }
  }

  // A compact linen-covered table and the three-tier cake from the Birthday concept.
  const x = -2.12, z = .79
  d.disk(x, .07, z, .32, .14, '#aa7852')
  d.disk(x, .37, z, .085, .61, '#bb895f')
  d.disk(x, .70, z, .40, .075, '#c79873')
  d.disk(x, .753, z, .407, .035, cream)
  for (let i = 0; i < 28; i++) {
    const a = i * Math.PI / 14
    d.ball(x + .38 * Math.cos(a), .45, z + .38 * Math.sin(a), .043,
      i % 4 === 0 ? '#eab4a7' : cream, .285, .026)
  }
  d.disk(x, .81, z, .33, .05, '#c2a9a1')
  d.disk(x, .86, z, .10, .07, '#ffe5bb', .17)
  d.disk(x, .913, z, .358, .051, '#fff2df')

  let bottom = .94
  const tiers = [
    { radius: .33, height: .27, color: '#f5cbd4' },
    { radius: .235, height: .23, color: '#fff0d1' },
    { radius: .145, height: .19, color: '#f3a9ba' },
  ]
  tiers.forEach(({ radius, height, color }, tier) => {
    d.disk(x, bottom + height / 2, z, radius, height, color)
    d.disk(x, bottom + height - .014, z, radius + .012, .036, tier === 1 ? '#f5c5d1' : '#fff1df')
    const beads = Math.round(2 * Math.PI * radius / .062)
    for (let j = 0; j < beads; j++) {
      const a = j * 2 * Math.PI / beads
      const px = x + radius * Math.cos(a), pz = z + radius * Math.sin(a)
      d.ball(px, bottom + .025, pz, .026, tier === 1 ? '#cb6886' : '#ffefd8')
      if (j % 2 === 0) {
        d.ball(px, bottom + height - .045, pz, .023, '#fff0db', .040, .023)
        d.ball(x + (radius - .033) * Math.cos(a), bottom + height + .014, z + (radius - .033) * Math.sin(a),
          .031, tier === 1 ? '#eab75c' : '#da6d91', .027, .031)
      }
    }
    bottom += height
  })
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5, px = x + .091 * Math.cos(a), pz = z + .091 * Math.sin(a)
    d.disk(px, bottom + .082, pz, .015, .164, colors[i])
    for (let j = 0; j < 2; j++) d.disk(px, bottom + .04 + j * .068, pz, .016, .015, cream)
    d.ball(px, bottom + .187, pz, .019, '#ffc44f', .043, .017)
    d.bulb(px, bottom + .19, pz + .005, .017)
  }

  // Wrapped gifts beside the opposite planter remain tucked against the wall.
  for (const [px, depth, size, color] of [[1.64, .78, .35, colors[0]], [2.06, .82, .30, colors[2]], [2.43, .77, .26, colors[1]]] as const) {
    d.box(px, size / 2, depth, size, size, size, color)
    d.box(px, size / 2, depth, size * .16, size + .01, size + .01, cream)
    d.box(px, size / 2, depth, size + .01, size * .16, size + .01, cream)
    for (const side of [-1, 1]) d.ball(px + side * .043, size + .02, depth, .056, cream, .025, .029, side * .3)
    d.ball(px, size + .029, depth, .024, cream)
  }
  for (let i = 0; i < 76; i++) {
    const px = (d.random() - .5) * 5.2, depth = .9 + d.random() * 2.9
    if (Math.abs(px) < .8 && depth < 1.5) continue
    d.box(px, .014, depth, .038 + d.random() * .044, .009, .024 + d.random() * .032,
      colors[i % colors.length], 0, d.random() * Math.PI)
  }
}
