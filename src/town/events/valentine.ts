import type { Decor } from './decor.ts'

const berry = '#d11048', blush = '#ffadbb', gold = '#ecac51'
const roses = [['#af1242', '#ef3359'], ['#ed5076', '#ff99aa'], ['#ed8c87', '#ffdbbf']]

// Reuse the same outline for the rose wreath, balloons and envelope seals.
export const heart = Array.from({ length: 32 }, (_, i) => {
  const t = i * Math.PI / 16
  return [Math.sin(t) ** 3, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2) / 16]
})

function rose(d: Decor, x: number, y: number, z: number, r: number) {
  const [shadow, petal] = roses[Math.floor(d.random() * roses.length)]
  const angle = d.random() * Math.PI
  d.ball(x, y, z, r, shadow, r, r * .68)
  for (let i = 0; i < 3; i++) {
    const a = angle + i * Math.PI * 2 / 3
    d.ball(x + .48 * r * Math.cos(a), y + .48 * r * Math.sin(a), z + .52 * r, .59 * r, petal, .31 * r, .3 * r, a + 1.22)
  }
}

function letter(d: Decor, x: number, y: number, z: number, w: number, angle: number) {
  d.box(x, y, z, w, w * .64, .026, '#fff1cf', angle)
  d.shape([[-.5, .31], [.5, .31], [0, -.1]], '#ffb896', x, y, z + .018, w, angle)
  d.shape(heart, berry, x, y - .05 * w, z + .046, .13 * w, angle)
}

function postbox(d: Decor) {
  const x = -2.23
  d.box(x, .068, .74, 1.07, .136, .77, '#802236')
  d.box(x, .174, .74, 1, .084, .73, gold)
  d.box(x, .78, .74, .94, 1.16, .62, berry)
  d.ball(x, 1.35, .74, .47, berry, .46, .31)
  d.box(x, 1.25, .74, 1.02, .085, .72, gold)
  d.box(x, 1.02, 1.055, .75, .17, .024, '#780e35')
  d.box(x, 1.13, 1.095, .84, .058, .14, '#ffc566')
  d.shape(heart, gold, x, 1.5, 1.06, .2)
  d.shape(heart, '#ffe5ce', x, 1.5, 1.09, .133)
  letter(d, x, .58, 1.07, .56, 0)
  letter(d, x - .08, .935, 1.116, .46, -.22)
}

function bouquet(d: Decor, x: number, size: number) {
  d.disk(x, .26, .79, size * .84, .52, '#b75737', size * .59)
  d.disk(x, .48, .79, size * .91, .106, '#f29769')
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7
    const dx = size * Math.cos(a), dy = size * Math.sin(a)
    d.ball(x + dx, .87 + dy, .8, .155, '#387451', .078, .07, a)
    rose(d, x + .77 * dx, .82 + .77 * dy, .962, size * .53)
  }
  rose(d, x, .825, .982, size * .62)
}

function balloon(d: Decor, base: number, x: number, y: number, r: number, color: string, angle: number) {
  d.line([[base, .9, .86], [(base + x) / 2, (y + .9) / 2, 1.07], [x, y - .87 * r, 1.112]], '#a76643', .011)
  d.shape(heart, color, x, y, 1.12, r, angle)
  d.ball(x - .48 * r, y + .69 * r, 1.16, .16 * r, '#fff2df', .057 * r, .024, .51)
}

export function valentine(d: Decor) {
  // A double heart above the sign with rose swags around both windows.
  for (const [x, y] of heart) {
    d.ball(1.04 * x, 5.77 + 1.04 * y, 1.04, .173, '#417654', .089, .08, Math.atan2(y, x))
    rose(d, .94 * x, 5.77 + .94 * y, 1.155, .137 + d.random() * .03)
  }
  d.shape(heart, gold, 0, 5.58, 1.04, .47)
  d.shape(heart, berry, 0, 5.58, 1.095, .37)
  d.bulb(-.13, 5.76, 1.15, .04)
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 9; i++) {
      const x = side * (.88 + 1.59 * i / 9), y = 5.41 - .22 * Math.sin(i * Math.PI / 9)
      d.ball(x, y + .09, .96, .166, '#397652', .079, .067, side * (i / 9 - .5))
      rose(d, x, y, 1.015, .134)
      if (i % 3 === 0) d.bulb(x, y - .14, 1.12, .033)
    }
    for (let i = 0; i < 8; i++) {
      d.ball(2.46 * side, 5.12 - i * .21, .69, .17, '#377153', .105, .07, i % 2 ? .6 : -.6)
      rose(d, 2.4 * side, 5.12 - i * .21, .78, .143)
    }
    for (let i = 0; i < 5; i++) rose(d, side * (1.36 + .243 * i), 3.56, .925, .169)
  }
  for (let i = -6; i <= 6; i++) {
    if (i % 2) d.shape(heart, berry, i * .345, 2.118, 1.43, .112)
    else d.bulb(i * .345, 2.2, 1.44, .034)
  }

  postbox(d)
  bouquet(d, -1.44, .177)
  bouquet(d, 2.17, .397)
  balloon(d, -2.53, -2.52, 2.16, .277, berry, .16)
  balloon(d, -2.53, -2.03, 1.99, .221, blush, -.18)
  balloon(d, 2.25, 2.09, 1.87, .32, berry, .16)
  balloon(d, 2.25, 1.69, 1.55, .246, blush, .26)
  balloon(d, 2.25, 2.5, 1.55, .27, '#ed2347', -.24)
}
