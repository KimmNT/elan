import type { Decor } from './decor.ts'

export function puddle(d: Decor, x: number, z: number, r: number) {
  for (const [u,v,s] of [[0,0,.95],[-.59,.13,.48],[.67,-.032,.5]]) {
    d.ball(x+u*r,.009,z+v*r,r*s,'#87bbd6',.008,r*s*.43)
  }
  for (let j=0; j<2; j++) {
    const u = x+(j-.5)*r*.74, v = z+(d.random()-.5)*r*.36
    d.line(Array.from({length:11}, (_,i) => [u+.14*Math.cos(i*.54),.023,v+.14*Math.sin(i*.54)]),'#def7ff',.012)
  }
  d.ball(x+.54*r,.02,z+.14*r,.19*r,'#e1f8ff',.006,.022)
}

export function rainy(d: Decor) {
  function hydrangea(x: number, y: number, z: number, r: number) {
    d.ball(x,y,z,r,'#5b79df')
    for (let i=0; i<16; i++) {
      const a = i*2.4, b = Math.cos(i*.31)*r*.9
      const u = x+b*Math.cos(a), v = y+Math.sin(i*.31)*r*.88, w = z+Math.abs(b*Math.sin(a))
      d.ball(u,v,w,r*.39,['#96c8ff','#698fed','#9d9aff'][i%3])
      d.ball(u,v,w+.38*r,r*.1,'#e4faff')
    }
  }
  for (const dir of [-1,1]) {
    for (let i=0; i<3; i++) {
      hydrangea(dir*(1.44+.36*i),3.54+i*.02,.9,.18)
      hydrangea(dir*2.41,4.1+i*.44,.72,.16)
    }
    const x = 2.16*dir
    d.disk(x,.27,.8,.39,.5,'#ae623f',.26)
    d.disk(x,.5,.8,.4,.09,'#ffd69c')
    for (let j=-1; j<=1; j++) {
      d.ball(x+j*.33,.75,.8,.18,'#387c55',.34,.23,-j*.87)
      hydrangea(x+j*.31,.85-Math.abs(j)*.14,1.02,.263)
    }
    d.canopy(x,1.48,.83,.7,dir<0 ? ['#ffad28','#ffe18b'] : ['#20a6c2','#b3ebff'])
    d.ball(x-.07,1.94,.83,.058,'#5f4140',.1,.056)
    d.line([[x-.07,1.89,.83],[x+.06,1.21,.83],[x+.19,.98,.83],[x+.29,1.12,.83]],'#8c4922',.028)
  }
  for (let i=0; i<28; i++) d.ball((d.random()-.5)*4.78,2.15-d.random()*.44,1.43,.018,'#a8eaff',.049,.019)
}
