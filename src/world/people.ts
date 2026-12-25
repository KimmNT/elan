import * as T from 'three'
import type { Look } from '../content/wardrobe.ts'
import { clothes, trousers } from '../content/guest-clothes.ts'
import type { StaffOutfit } from '../content/uniform.ts'
import { buildOwner } from './owner-model.ts'
import { box, finish, group, oval, cylinder } from './props.ts'

export { guestClothes } from '../content/guest-clothes.ts'
export type { StaffOutfit } from '../content/uniform.ts'

const complexion = [0xd8a282, 0xb98062, 0xe5b69a, 0xc08d70, 0xdc9b77, 0xd0a189, 0xc08d6c, 0xeec2a0, 0xab7456]
const hairColors = [0x523630, 0x743e2e, 0x382c30, 0x78665d, 0x67452b, 0x3e3435, 0x413335, 0x9e5c3f, 0x32282c]
const shoe = 0xeadbc5
const glasses=new T.TorusGeometry(.052,.005,6,24)
const frameFinish=new T.MeshStandardMaterial({color:0x724930})

export class Person {
  root: T.Group
  private body: T.Group
  private legs: T.Object3D[] = []
  private knees: T.Object3D[] = []
  private cloth: T.Skeleton[] = []
  // Staff only: the meshes dress() recolours, and what each wore before it (to put the old look back).
  private clothing: T.Mesh[] = []
  private aprons: T.Mesh[] = []
  private pockets: T.Mesh[] = []
  private original = new Map<T.Mesh, T.Material | T.Material[]>()
  private arms: T.Object3D[] = []
  private head: T.Group
  private hem?: T.Group
  private eyes: T.Object3D[] = []
  private mouth?: { smile: T.Object3D; frown: T.Object3D }
  private sad = false
  private forearms: T.Object3D[] = []
  private idle = 0
  private gesture: number
  private phase = 0
  private sit = 0

  /** `man` gives a guest or staff member broader shoulders, short hair, trousers and no bows (the owner uses `look`). */
  constructor(parent: T.Object3D, person: number, role: 'player' | 'guest' | 'staff', look?: Look, uniform?: number,
    man = false) {
    this.gesture = role === 'player' ? 0 : (person + 1) % 3
    if (look) {
      // The owner is built from smooth surfaces with the same rig, so pose() animates both alike.
      const rig = buildOwner(parent, look)
      this.root = rig.root
      this.body = rig.body
      this.head = rig.head
      this.hem = rig.hem
      this.legs = rig.legs
      this.knees = rig.knees
      this.arms = rig.arms
      this.forearms = rig.forearms
      this.eyes = rig.eyes
      this.mouth = rig.mouth
      this.cloth = rig.cloth
      return
    }
    const index = Math.abs(person) % clothes.length
    const skin = complexion[index]
    const hair = hairColors[index]
    const iris = 0x3a2525
    const pants = trousers[index]
    // Men on looks 2, 5 and 8 wear an open jacket: torso and sleeves in the jacket colour, the shirt showing down the front.
    const jacket = man && role === 'guest' && index % 3 === 2
    const shirt = role === 'player' ? 0x514a46 : jacket ? trousers[(index + 4) % 9] : clothes[index]
    this.root = group(parent, 0, 0, 0)
    this.body = group(this.root, 0, 0, 0)
    const body = this.body
    // Men: shoulders 1.13 and hips 0.96 as wide, as on the owner's male body (owner-model.ts).
    const shoulders = man ? 1.13 : 1
    const staff = role === 'staff'
    // Staff clothes and apron parts, for dress(): meshes only, their shared materials are swapped, never edited.
    const worn = (part: T.Mesh, into: T.Mesh[]) => { if (staff) into.push(part); return part }
    worn(oval(body, 0, .66, 0, .177 * (man ? .96 : 1), .155, .117, pants), this.clothing)
    worn(oval(body, 0, .87, 0, .193 * shoulders, .25, .124, shirt), this.clothing)
    oval(body, 0, 1.073, .007, .067, .10, .067, skin)
    const head = this.head = group(body, 0, 1.263, .016)
    head.scale.setScalar(1.19)
    const player=role==='player'
    const ribbon = player ? 0xeaa998 : [0xffcf87,0xf0da9c,0xb599cd,0xd8b08e,0x9eafcf,0xf4b9ad,0xe6dbab,0x97ad88,0xef7d67][index]
    const style = player ? 1 : role==='staff' && uniform===undefined ? 4 : index
    const hairTie = (x:number,y:number,z:number) => {
      const bow=group(head,x,y,z)
      for(const s of [-1,1]) oval(bow,s*.045,0,0,.044,.035,.033,ribbon).rotation.z=s*.37
      oval(bow,0,0,.013,.021,.022,.032,0xfce3b7)
    }
    // Men's hair ends above the nape.
    if (man) oval(head,0,.105,-.035,.184,.16,.168,hair)
    else oval(head,0,.042,-.034,.2,.219,.183,hair)
    oval(head,0,-.002,.038,.172,.168,.152,skin)
    for (const side of [-1,1]) {
      oval(head,.166*side,-.023,.04,.031,.047,.029,skin)
      if (man) {
        // Short sideburns instead of earrings and side locks.
        oval(head,side*.158,.03,.035,.026,.07,.05,hair)
      } else {
        oval(head,.177*side,-.059,.06,.016,.018,.015,0xfed598)
        if (style===0 || style===3 || style===7) {
          oval(head,side*.119,-.11,-.083,.086,.192,.09,hair).rotation.z=side*.12
        } else if (style===2 || style===5) {
          oval(head,side*.158,-.042,.001,.058,.121,.112,hair)
        } else if(style===6 || style===8) {
          oval(head,side*.144,.173,-.093,.079,.08,.094,hair)
        }
      }
      const eye=oval(head,side*.067,.002,.177,.019,.028,.012,iris)
      this.eyes.push(eye)
      this.eyes.push(oval(head,side*.067-.004,.012,.187,.006,.007,.004,0xfff4d9))
      oval(head,side*.073,.049,.166,.029,.007,.007,hair).rotation.z=-side*.15
      oval(head,side*.104,-.037,.153,.029,.014,.009,0xd88377).rotation.y=side*.6
      if(style===3 || style===8) {
        const frame=new T.Mesh(glasses,frameFinish)
        frame.position.set(side*.065,0,.196)
        head.add(frame)
      }
      oval(body,side*.057,1.037,.088,.063,.044,.021,0xffe5c1).rotation.z=side*.46
    }
    if(style===3 || style===8)box(head,0,.01,.196,.026,.008,.008,0x724930)
    if (man) this.shortHair(head, index, hair)
    else {
      if(style===1 || style===4) {
        oval(head,.006,.221,-.098,.113,.095,.109,hair)
        hairTie(.015,.226,.086)
      }
      if(style===0 || style===7) {
        oval(head,0,-.1,-.14,.163,.212,.095,hair)
        hairTie(-.126,.131,.162)
      }
      if(style===2 || style===6) {
        for(let i=-2;i<=2;i++) oval(head,i*.059,.121-.007*i*i,.127-.012*i*i,.057,.074,.057,hair)
        box(head,.143,.109,.143,.019,.071,.018,ribbon).rotation.z=.55
      } else {
        oval(head,-.066,.119,.106,.14,.067,.083,hair).rotation.z=.39
        oval(head,.115,.087,.092,.067,.101,.074,hair).rotation.z=.44
      }
    }
    oval(head,0,-.027,.189,.014,.015,.011,skin)
    for(const side of [-1,1])oval(head,side*.013,-.067,.179,.018,.006,.006,0x944d46).rotation.z=side*.28
    if(role==='guest') {
      const skirt = !man && (index===0 || index===2 || index===7)
      if(skirt) {
        this.hem=group(body,0,.705,0)
        const hem=cylinder(this.hem,0,-.127,0,.181,.245,.254,trousers[index])
        hem.scale.z=.69
        cylinder(this.hem,0,-.24,0,.241,.245,.014,ribbon).scale.z=.69
      } else {
        box(body,0,.633,0,.342,.155,.215,trousers[index],.06)
      }
      if(man && index%3===1) {
        // A knit with a rolled collar.
        oval(body,0,1.03,.01,.092,.04,.085,shirt)
      } else if(jacket) {
        // The shirt between the open fronts, and the lapels.
        box(body,0,.9,.098,.1,.33,.04,clothes[index],.02)
        for(const side of [-1,1]) box(body,side*.062,.99,.11,.035,.15,.02,shirt,.01).rotation.z=side*.3
      } else if(!man && (index===1 || index===5 || index===8)) {
        oval(body,0,1.024,.066,.132,.047,.087,ribbon)
        oval(body,.09,.954,.123,.038,.097,.021,ribbon).rotation.z=.36
      }
      if(index===3 || index===6) {
        for(const side of [-1,1]) {
          box(body,side*.115,.824,.098,.052,.355,.042,trousers[index],.013).rotation.z=side*-.055
          oval(body,side*.119,.926,.119,.013,.014,.01,0xe7b56b)
        }
      }
      for(const y of [.806,.88,.948]) oval(body,0,y,.124,.012,.012,.009,0xffdfb7)
      if(index%3===0) {
        box(body,0,.691,0,.351,.049,.255,0x684c3b)
        box(body,0,.691,.13,.053,.04,.013,0xebbf80)
      }
    }
    if (role !== 'guest') {
      const apron = role === 'player' ? 0x92997a : uniform ?? 0xba8b86
      const strap = (part: T.Mesh) => worn(part, this.aprons)
      strap(box(body, 0, .87, .117, .22, .237, .034, apron, .017))
      strap(box(body, 0, .665, .104, .351, .285, .056, apron, .022))
      worn(box(body, 0, .65, .139, .15, .105, .024, role === 'player' ? 0xa1a787 : uniform ?? 0xbb9991), this.pockets)
      box(body,0,.692,.15,.145,.014,.01,0xf6d6ab)
      for(const side of [-1,1]) oval(body,side*.085,.955,.136,.014,.014,.012,0xedbd74)
      strap(box(body,0,.742,-.113,.342,.048,.039,apron))
      for (const side of [-1, 1]) {
        strap(box(body,.087*side,1.005,.084,.034,.14,.033,apron))
        strap(box(body,.087*side,1.047,0,.034,.028,.195,apron))
        strap(box(body,.015*side,.899,-.113,.036,.357,.033,apron)).rotation.z=-.67*side
        strap(oval(body,.053*side,.734,-.157,.06,.033,.029,apron)).rotation.z=side*.35
        strap(box(body,.044*side,.68,-.14,.031,.135,.026,apron)).rotation.z=side*.45
      }
      oval(body,0,.738,-.16,.023,.025,.021,0xe4c490)
    }
    for (const side of [-1, 1]) {
      const leg = new T.Bone()
      leg.position.set(side * .088, .65, 0)
      this.root.add(leg)
      const legColor = role==='guest' && !man && [0,2,7].includes(index) ? 0x645255 : pants
      const knee = new T.Bone()
      knee.position.y = -.29
      leg.add(knee)
      this.knees.push(knee)
      worn(cylinder(leg, 0, -.171, 0, .084, .077, .242, legColor), this.clothing)
      worn(oval(knee, 0, 0, 0, .077, .077, .077, legColor), this.clothing)
      worn(cylinder(knee, 0, -.122, 0, .077, .068, .245, legColor), this.clothing)
      worn(oval(leg, 0, -.087, 0, .087, .154, .088, legColor), this.clothing)
      oval(knee, 0, -.238, .009, .07, .065, .069, 0xffe4b9)
      oval(knee, 0, -.298, .042, .089, .063, .138, shoe)
      this.legs.push(leg)
      const arm = group(body, side * .191 * shoulders, .981, .006)
      arm.rotation.z = .14 * side
      worn(oval(arm, 0, -.08, 0, .066, .117, .063, shirt), this.clothing)
      const elbow = group(arm, 0, -.171, 0)
      oval(elbow, 0, -.079, .015, .043, .118, .046, skin)
      oval(elbow, 0, -.194, .02, .049, .069, .046, skin)
      if (side < 0) {
        box(elbow, 0, -.143, .016, .095, .039, .095, 0x49372e, .014)
        oval(elbow, .046, -.143, .016, .015, .032, .032, 0xf9d18b)
      }
      this.forearms.push(elbow)
      this.arms.push(arm)
    }
  }

  /** Five short cuts by look (crop, side part, curls, buzz, tied back), with a beard or stubble on looks 1, 4 and 7. */
  private shortHair(head: T.Group, index: number, hair: number) {
    const cut = index % 5
    if (cut === 0) oval(head,0,.142,.06,.16,.07,.13,hair)
    if (cut === 1) {
      oval(head,-.03,.15,.07,.17,.072,.135,hair).rotation.z=.12
      oval(head,.09,.12,.13,.07,.04,.05,hair).rotation.z=.5
    }
    if (cut === 2) {
      // Short curls: a full crown with small curls along the hairline.
      oval(head,0,.135,.04,.172,.085,.15,hair)
      for (let i = -3; i <= 3; i++) oval(head,i*.045,.14-.004*i*i,.15-.01*i*i,.035,.035,.035,hair)
    }
    if (cut === 3) oval(head,0,.1,.03,.177,.12,.165,hair)
    if (cut === 4) {
      oval(head,0,.15,.05,.165,.07,.14,hair)
      oval(head,0,.1,-.19,.05,.05,.05,hair)
    }
    if (index === 1 || index === 4 || index === 7) {
      const full = index === 4
      if (full) oval(head,0,-.12,.11,.14,.085,.09,hair)
      else oval(head,0,-.1,.065,.15,.06,.105,hair)
      if (full) oval(head,0,-.05,.18,.045,.012,.012,hair)
    }
  }

  /**
   * Staff only: wear a store's uniform (clothes) and apron colours, or with no outfit the role apron and guest clothes the
   * model was built with. Each mesh swaps to the shared material of its new colour; the material itself is never edited,
   * so guests, who share it, keep their clothes. Position, pose and visibility are untouched.
   */
  dress(outfit?: StaffOutfit) {
    const parts = [...this.clothing, ...this.aprons, ...this.pockets]
    if (!parts.length) return
    if (!this.original.size) for (const part of parts) this.original.set(part, part.material)
    for (const part of parts) part.material = this.original.get(part)!
    if (!outfit) return
    for (const part of this.clothing) part.material = finish(outfit.clothes)
    for (const part of this.aprons) part.material = finish(outfit.apron)
    // The pocket is a shade of the apron so it still shows.
    const pocket = new T.Color(outfit.apron)
    pocket.lerp(new T.Color(pocket.getHSL({ h: 0, s: 0, l: 0 }).l > .5 ? 0x000000 : 0xffffff), .14)
    for (const part of this.pockets) part.material = finish(pocket.getHex())
  }

  dispose() {
    for (const skeleton of this.cloth) skeleton.dispose()
    this.root.removeFromParent()
  }

  /** Hungry or thirsty: the owner frowns and keeps heavier lids. Returns true when the face changed. */
  mood(unhappy: boolean) {
    if (this.sad === unhappy) return false
    this.sad = unhappy
    if (this.mouth) {
      this.mouth.smile.visible = !unhappy
      this.mouth.frown.visible = unhappy
    }
    return true
  }

  pose(dt: number, walking: boolean, seated: boolean, sweep?: number, serving=false) {
    const wasActive = this.idle >= 5
    this.idle = walking || seated || serving || sweep !== undefined ? 0 : this.idle + dt
    if (this.idle > 7.25) {
      this.idle = 0
      this.gesture = (this.gesture + 1) % 3
    }
    const time = Math.max(0, this.idle - 5)
    const weight = Math.sin(Math.PI * Math.min(1, time / 2.25)) ** 2
    const watch = this.gesture === 0 ? weight : 0
    const scratch = this.gesture === 1 ? weight : 0
    const sleepy = this.gesture === 2 ? weight : 0
    const working = sweep !== undefined
    // An unhappy owner (hungry or thirsty) keeps heavier lids.
    const open = this.sad ? .021 : .028
    this.eyes.forEach((eye,i)=>{
      if(i%2) eye.visible=sleepy<.55
      else eye.scale.y=open-(open-.004)*sleepy
    })
    this.head.rotation.set(-.10 + .58 * watch + .55 * sleepy + (working ? .42 : serving ? .49 : 0), -.38 * watch, -.23 * scratch + .18 * sleepy)
    this.body.rotation.set(working ? .13 : 0, working ? .34 * sweep : -.22 * watch, .065 * sleepy)

    this.phase += dt * (walking ? 12 : 2.6)
    this.sit = T.MathUtils.damp(this.sit, Number(seated), 12, dt)
    this.body.position.z = this.sit*.098
    this.body.position.y = -.105 * this.sit + Math.sin(this.phase * 2) * (walking ? .027 : .007)
    if(this.hem) {
      // Allow room for the leading knee while walking and drape over the lap when seated.
      this.hem.rotation.x=-this.sit*.83
      this.hem.scale.z=1+(walking ? .45*Math.abs(Math.sin(this.phase)):0)+.14*this.sit
    }
    this.legs.forEach((leg, i) => {
      const swing = walking ? Math.sin(this.phase + i * Math.PI) * .53 : 0
      leg.rotation.x = T.MathUtils.lerp(swing, -1.32, this.sit)
      this.knees[i].rotation.x=T.MathUtils.lerp(walking?Math.max(0,-swing)*.48:0,1.04,this.sit)
      leg.position.y = .65 - this.sit * .105
      const arm = this.arms[i]
      const elbow = this.forearms[i]
      const side = i ? 1 : -1
      if(serving || seated) {
        const stroke=serving && i ? Math.sin(this.phase*3) : 0
        const reach=serving ? 1 : this.sit
        arm.rotation.set(-reach*(1.19+.11*stroke),-side*.28*reach,.14*side)
        elbow.rotation.set(-reach*(serving ? .64 : 1.18),0,.09*stroke)
        return
      }
      const lift = i ? scratch * (2.26 + .11*Math.sin(time*19)) + .23*sleepy : watch*.78 + 1.17*sleepy
      arm.rotation.set(working ? (i ? -1.22 : -.77) : T.MathUtils.lerp(-swing * .74, -.80, this.sit) - lift,
        working ? -side * .52 : i ? -.12 * scratch : .42 * (watch+sleepy), side * (.14 + (i ? sleepy*2.28 : 0)))
      elbow.rotation.set(working ? -.36 : i ? -.8*scratch-.48*sleepy : -1.36*watch-1.4*sleepy,
        0, i ? .29*scratch+.36*sleepy : watch*.51+sleepy*.44)
    })
    return serving || wasActive || this.idle >= 5 || Math.abs(this.sit-Number(seated))>.003
  }
}
