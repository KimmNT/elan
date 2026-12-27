import type { Decor } from './decor.ts'

const gold = '#ffc637'
const red = '#ff2719'

export function lantern(d: Decor, x: number, y: number, z: number, s: number) {
  d.ball(x, y, z, .36*s, red, .41*s)
  for (const dir of [-1, 1]) {
    d.disk(x, y+dir*.38*s, z, .155*s, .075*s, gold)
    d.disk(x, y+dir*.44*s, z, .11*s, .05*s, '#952117')
  }
  for (let i = -2; i <= 2; i++) {
    const a = i * Math.PI / 6
    d.line(Array.from({ length: 7 }, (_, j) => {
      const b = .33 + j * .41, r = .364*s*Math.sin(b)
      return [x+r*Math.sin(a), y+.41*s*Math.cos(b), z+r*Math.cos(a)]
    }), i%2 ? '#be3814' : gold, .011*s)
  }
  d.disk(x,y-.55*s,z,.018*s,.22*s,gold)
  d.disk(x,y-.74*s,z,.035*s,.23*s,red,.071*s)
  d.bulb(x,y-.61*s,z,.05*s)
}

function blossom(d: Decor, x: number, y: number, z: number, r: number) {
  const color = d.random() < .5 ? '#fff465' : '#ffca05'
  for (let i = 0; i < 5; i++) {
    const a = 2*Math.PI*i/5
    d.ball(x+.53*r*Math.cos(a),y+.53*r*Math.sin(a),z,r*.53,color,r*.42,r*.31,a)
  }
  d.ball(x,y,z+.38*r,.28*r,'#ff8602')
}

export function tet(d: Decor) {
  d.box(0,4.75,.81,2.4,.8,.2,'#782113')
  for (const dir of [-1,1]) {
    for (const [x,y,s] of [[1.56,4.84,.72],[2.34,4.59,1]]) {
      d.disk(dir*x,(5.38+y)/2,.99,.017,5.38-y,gold)
      lantern(d,dir*x,y,.99,s)
    }
    for (let j=0; j<5; j++) blossom(d,dir*(1.33+j*.23),3.48+d.random()*.14,.94,.15)
    for (let j=0; j<3; j++) lantern(d,dir*(1.12+j*.49),2.04,1.44,.395)
    const x = dir*2.18
    d.disk(x,.35,.8,.38,.56,'#b81219',.27)
    d.disk(x,.64,.8,.4,.08,gold)
    d.disk(x,.08,.8,.3,.05,gold)
    d.box(x,.37,1.14,.18,.18,.02,gold,Math.PI/4)
    d.disk(x,1.05,.8,.064,.88,'#6c381b')
  }

  // Mai vàng with lucky envelopes.
  for (const [dx,h] of [[-.69,1.8],[-.49,2.35],[.17,2.61],[.67,2.19],[.75,1.65],[-.1,1.84]]) {
    const x = -2.18 + dx
    d.line([[-2.18,1.14,.8],[-2.18+dx*.49,h-.48,.84],[x,h,.91]],'#70381c',.042)
    for (let i=0; i<8; i++) {
      const a = i*Math.PI/4, u = x+.24*Math.cos(a), v = h+.21*Math.sin(a)
      d.line([[x,h-.14,.91],[u,v,.96]],'#713517',.016)
      d.ball(u,v-.05,.94,.15,'#6c9e2c',.058,.065,a)
      blossom(d,u,v,.99,.11)
      blossom(d,u+.14*d.random(),v+.15*d.random(),1.06,.079)
    }
    d.disk(x,h-.12,1.17,.011,.25,gold)
    d.box(x,h-.34,1.17,.17,.27,.034,red)
    d.box(x,h-.34,1.19,.08,.08,.01,gold,Math.PI/4)
  }
  // Kumquats.
  for (let i=0; i<5; i++) for (let j=0; j<10; j++) {
    const a = Math.PI*(.2*j+i*.13), r = .44-.07*i
    const x = 2.18+r*Math.cos(a), y = 1.1+i*.24, z = .8+r*Math.sin(a)
    d.ball(x,y,z,.25,i%2 ? '#42832a' : '#689f2e',.32,.26)
    for (let k=0; k<2; k++) {
      const b = a+d.random()-.5
      d.ball(x+.25*Math.cos(b),y+(d.random()-.5)*.42,z+.26*Math.sin(b),.085,k ? '#ff8605' : '#ffb713')
    }
  }
}
