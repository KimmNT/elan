import type { Decor } from './decor.ts'

export function halloween(d: Decor) {
  const plum = '#44203d', orange = '#f58a25', golden = '#ffb63f'
  function pumpkin(x: number, y: number, z: number, size: number, face = false, color = '#ef711c') {
    // Radial lobes, a bent stem and a thin dark face on the front of the pumpkin.
    for (let i = 0; i < 9; i++) {
      const a = i * 2 * Math.PI / 9
      d.ball(x + .35 * size * Math.cos(a), y + .68 * size, z + .31 * size * Math.sin(a),
        .65 * size, color, .68 * size, .52 * size)
    }
    d.disk(x - .02 * size, y + 1.44 * size, z, .08 * size, .30 * size, '#62452d', .11 * size)
    d.ball(x - .06 * size, y + 1.58 * size, z, .09 * size, '#62452d', .095 * size, .07 * size)
    if (!face) return
    const front = z + .845 * size
    for (const side of [-1, 1]) {
      d.shape([[-.18, 0], [.17, 0], [0, .33]], plum, x + side * .33 * size, y + .83 * size, front, size)
    }
    d.shape([[-.54, .14], [-.30, .03], [-.29, -.08], [-.11, -.08], [-.10, .03],
      [.36, .03], [.57, .16], [.42, -.15], [.14, -.23], [.14, -.12],
      [-.03, -.12], [-.03, -.24], [-.35, -.18]], plum, x, y + .59 * size, front, size)
  }

  // Window boxes and the two pumpkin clusters share the salon's original planter footprint.
  for (const side of [-1, 1]) {
    pumpkin(side * 2.12, .015, .80, .43, true)
    pumpkin(side * 1.47, .015, .82, .23, false, golden)
    pumpkin(side * 2.61, .015, .76, .18, false, '#db541e')
    d.box(side * 1.82, 3.19, .61, 1.20, .23, .42, '#533949')
    pumpkin(side * 1.81, 3.30, .66, .24, true)
    for (const dx of [-.35, .35]) {
      pumpkin(side * 1.81 + dx, 3.30, .66, .13, false, golden)
      d.ball(side * 1.81 + dx, 3.39, .54, .12, '#92794a')
    }
  }

  // Two coordinated strings of cloth pennants keep the shop name visible.
  for (const [height, z, width] of [[5.32, 1.02, 5.14], [2.22, 1.50, 4.62]]) {
    const curve = (t: number) => height - .32 * Math.sin(Math.PI * t)
    d.line(Array.from({ length: 11 }, (_, i) => [width * (i / 10 - .5), curve(i / 10), z]), '#62233e', .017)
    for (let i = 0; i < 13; i++) {
      const t = (i + .5) / 13
      d.shape([[-.14, 0], [.14, 0], [0, -.29]], i % 2 ? orange : plum,
        width * (t - .5), curve(t), z + .022, 1, -.21 * Math.cos(Math.PI * t))
    }
  }

  // Flat, friendly bat silhouettes are attached to the façade, above and beside the sign.
  const wing = [[0, .15], [.19, .41], [.17, .20], [.54, .40], [1, .34],
    [.72, .06], [.68, -.16], [.44, -.09], [.29, -.28], [.12, -.20], [0, -.46]]
  function bat(x: number, y: number, z: number, size: number) {
    for (const side of [-1, 1]) {
      d.shape(wing.map(([px, py]) => [px * side, py]), plum, x, y, z, size)
      d.ball(x + .048 * side, y + .018, z + .025, .014, '#ffdc76', .019, .012)
    }
  }
  bat(.02, 4.43, 1.04, .42)
  bat(-1.85, 4.18, .69, .30)
  bat(1.87, 4.22, .69, .27)
  for (let i = 0; i < 48; i++) {
    const x = (d.random() - .5) * 5.4, z = .85 + d.random() * 2.8
    if (Math.abs(x) < .85 && z < 1.55) continue
    d.ball(x, .02, z, .044 + d.random() * .031, [orange, golden, '#b94b32', '#cf6c36'][i % 4], .014, .037)
  }
}
