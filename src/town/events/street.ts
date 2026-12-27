import { places, rows, type RowId } from '../layout.ts'
import { birthday } from './birthday.ts'
import { christmas } from './christmas.ts'
import { halloween } from './halloween.ts'
import { puddle, rainy } from './rainy.ts'
import { lantern, tet } from './tet.ts'
import { heart, valentine } from './valentine.ts'
import type { Decor } from './decor.ts'
import type { TownLook } from './calendar.ts'

const salon = { Christmas: christmas, Halloween: halloween, 'Rainy season': rainy, 'Tết 2027': tet, 'Valentine’s Day': valentine, Birthday: birthday }

// The first four colours replace foliage, then the salon stripe, café parasol and pavement.
const palettes: Record<TownLook, string[]> = {
  Christmas: ['#2a654d','#548956','#8ebd73','#468258','#519475','#cb3044','#ebcfa4'],
  Halloween: ['#56653d','#9f9439','#f7a042','#bc6928','#723e65','#934d72','#e9b781'],
  'Rainy season': ['#315e51','#56935b','#92b965','#508058','#418e94','#349da3','#adc1c7'],
  'Tết 2027': ['#518030','#84ad39','#f3c530','#72a543','#db2026','#e42425','#f5c68a'],
  'Valentine’s Day': ['#57824d','#82a953','#ff94a9','#82a155','#e4507a','#e34569','#f3c6b3'],
  Birthday: ['#549469','#7cb950','#bada60','#74a95c','#46b6ad','#ff6996','#ffdaaf'],
}

export function townPalette(look: TownLook, green: string[]) {
  const colors = palettes[look]
  const map = new Map(green.map((color, i) => [color, colors[i]]))
  map.set('#78a082', colors[4])
  map.set('#ed7049', colors[5])
  for (const tile of ['#e8c39c','#f0cda8','#edc49c','#e5bf98']) map.set(tile, colors[6])
  return map
}

const flags = ['#ff486e','#ffd83b','#42cec5','#9980e4']
function ornament(d: Decor, look: TownLook, x: number, y: number, z: number, i: number) {
  switch (look) {
    case 'Birthday':
      d.shape([[-.23,0],[0,-.42],[.23,0]],flags[i%4],x,y,z)
      break
    case 'Valentine’s Day':
      d.shape(heart,i%2 ? '#ffa3af' : '#dc1649',x,y-.19,z,.21)
      break
    case 'Tết 2027':
      lantern(d,x,y-.22,z,.52)
      break
    case 'Christmas':
      d.ball(x,y-.13,z,.16,i%2 ? '#ef2547' : '#ffbc33')
      d.disk(x,y,z,.07,.09,'#ffe28e')
      break
    case 'Halloween':
      for (let j=-1; j<=1; j++) d.ball(x+.115*j,y-.19,z,.14,i%2 ? '#ff730d' : '#713278',.18,.16)
      d.disk(x,y,z,.038,.11,'#556627')
      break
    case 'Rainy season':
      d.ball(x,y-.14,z,.085,'#74c4ff',.14,.085)
      d.ball(x+.02,y-.1,z+.06,.032,'#d5faff')
  }
}

export function decorateRow(d: Decor, look: TownLook, row: RowId) {
  for (const id of rows[row].lots) {
    if (id === 'park') continue
    const { x, y } = places[id]
    if (id === 'salon') salon[look](d)
    else {
      const z = id === 'cityhall' ? .62 : .14
      const cord = Array.from({length:17}, (_,i) => [x+(i-8)*.3, y-1.27-.24*Math.sin(i*Math.PI/16), z])
      d.line(cord,look === 'Christmas' ? '#26613f' : '#885238',look === 'Christmas' ? .084 : .021)
      cord.forEach(([u,v],i) => {
        if (i%2 === 0 && (look !== 'Tết 2027' || i%4 === 0)) ornament(d,look,u,v,z+.08,i/2)
        else d.bulb(u,v-.06,z+.08,.05)
      })
    }
    if (look === 'Rainy season') {
      puddle(d,x-.64,2.04,.97)
      puddle(d,x+2.15,1.81,.58)
    }
    if (look === 'Valentine’s Day' || look === 'Tết 2027' || look === 'Birthday') {
      const colors = look === 'Birthday' ? flags : look === 'Tết 2027' ? ['#ffcf23','#fa9e12'] : ['#ff849a','#da1851']
      for (let i=0; i<24; i++) d.ball(x+d.random()*5-2.5,.019,1.32+d.random()*1.28,.066,colors[i%colors.length],.01,.036)
    }
  }
}

export function decoratePark(d: Decor, look: TownLook) {
  for (const x of [-4.1,6.9]) {
    for (let i=0; i<12; i++) {
      const a = Math.PI*i/6, u = x+2.19*Math.cos(a), z = 14.51+2.19*Math.sin(a)
      if (look === 'Rainy season') {
        if (i%4 === 0) puddle(d,u+Math.cos(a),z+Math.sin(a),.6)
        d.ball(u,.54,z,.22,'#97a3ff')
      } else if (look === 'Birthday') {
        if (i%3 !== 0) continue
        d.disk(u,.97,z,.015,1.11,'#fff7da')
        d.ball(u,1.71,z,.28,flags[i%4],.35,.28)
      } else {
        const height = look === 'Tết 2027' ? 1.31 : .79
        if (look === 'Tết 2027') d.disk(u,.83,z,.025,.93,'#af3b24')
        ornament(d,look,u,height,z,i)
        d.bulb(u,height+.05,z,.063)
      }
    }
  }
}
