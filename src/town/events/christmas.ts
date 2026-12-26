import type { Decor } from './decor.ts'

const pine = ['#126040', '#1f8756', '#408941', '#125738']

function bow(d: Decor, x: number, y: number, z: number, size: number) {
  for (const side of [-1, 1]) {
    d.shape([[0, 0], [.22 * side, .19], [.36 * side, .17], [.39 * side, -.08], [.29 * side, -.15]],
      '#ed1434', x, y, z, size)
    d.shape([[0, 0], [.18 * side, .02], [.31 * side, -.36], [.18 * side, -.31], [.1 * side, -.41]],
      '#cd0c21', x, y, z - .03, size)
    d.ball(x + side * size * .22, y + .018, z + .035, .14 * size, '#a60927', .052 * size, .04 * size, side * .26)
  }
  d.ball(x, y, z + .075, .115 * size, '#ff3841', .11 * size, .09 * size)
}

function gift(d: Decor, x: number, size: number, color: string) {
  d.box(x, size / 2, .82, size, size, size, color)
  d.box(x, size / 2 + .005, .82, size * .23, size + .01, size + .02, '#ffe688')
  d.box(x, size / 2 + .0075, .82, size + .02, size + .015, size * .23, '#ffe096')
  bow(d, x, size, .87, size)
}

function tree(d: Decor) {
  const x = -2.35
  d.disk(x, .14, .75, .16, .28, '#854635')
  for (let i = 0; i < 4; i++) {
    const radius = .44 - .064 * i, y = .54 + i * .341
    d.disk(x, y, .75, .012, .67, pine[i], radius)
    for (let j = 0; j < 7; j++) {
      const angle = j * Math.PI / 6
      const px = x + Math.cos(angle) * radius * .83, pz = .75 + Math.sin(angle) * radius * .85
      if (j % 2) d.bulb(px, y - .22, pz, .045)
      else d.ball(px, y - .22, pz, .068, j % 4 ? '#ff2b29' : '#ffd54b')
    }
  }
  d.shape(Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? .096 : .224, angle = i * Math.PI / 5
    return [Math.sin(angle) * r, Math.cos(angle) * r]
  }), '#ffe769', x, 1.94, .84)
  d.bulb(x, 1.94, .89, .047)
}

export function christmas(d: Decor) {
  const sprig = () => pine[Math.floor(d.random() * pine.length)]
  for (const side of [-1, 1]) {
    // Evergreen swags under the eaves and down the outer shutters.
    for (let i = 0; i <= 20; i++) {
      const x = side * 2.56 * i / 20, y = 5.36 - .32 * Math.sin(i * Math.PI / 20)
      d.ball(x, y, .98, .145, sprig(), .13 + d.random() * .055, .14)
      if (i % 3 === 1) d.bulb(x, y - .095, 1.125, .054)
      if (i % 5 === 2) d.ball(x, y + .055, 1.12, .082, i % 2 ? '#ffc131' : '#ef1532')
    }
    bow(d, 2.56 * side, 5.36, 1.14, 1.17)
    for (let i = 0; i < 13; i++) {
      const x = side * (i < 8 ? 2.37 : 2.29 - (i - 8) * .227)
      const y = Math.max(3.48, 5.1 - i * .21)
      d.ball(x, y, .71, .176, sprig())
      d.ball(x, y + .04, .86, .082, i % 3 ? '#dd1837' : '#ffd9a7')
    }
    bow(d, side * 2.22, 3.53, 1.02, .85)
  }
  bow(d, 0, 5.36, 1.14, 1.17)
  for (let i = -8; i <= 8; i++) d.bulb(i * .28, 2.14, 1.45, .054)

  // Window wreath on the door, leaving the handle and step clear.
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI / 10, x = .32 * Math.cos(a), y = 1.55 + .32 * Math.sin(a)
    d.ball(x, y, .85, .104, sprig())
    if (i % 4 === 0) d.bulb(x, y, .95, .035)
  }
  bow(d, 0, 1.86, .98, .61)
  tree(d)
  gift(d, -1.66, .49, '#ff2036')
  gift(d, -1.26, .28, '#fbad43')
  gift(d, 1.45, .51, '#c70b29')
  gift(d, 1.92, .34, '#ffc640')
  d.disk(2.42, .25, .8, .32, .5, '#b75736', .24)
  d.disk(2.42, .48, .8, .35, .1, '#f39865')
  for (let i = -2; i <= 2; i++) {
    d.ball(2.42 + i * .069, .77, .8, .108, sprig(), .39, .14, -i * .286)
    d.ball(2.42 + i * .11, .64, 1.04, .095, i % 2 ? '#cf1f31' : '#f55139')
  }
}
