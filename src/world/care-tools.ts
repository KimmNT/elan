import * as T from 'three'
import { box, cylinder, group } from './props.ts'

export const CARE_ACTION_SECONDS = 1.34

/** The same tools and hand placement for the owner and cleaner in every shop. */
export function careTools(scene: T.Scene) {
  const broom = group(scene,0,0,0)
  cylinder(broom,0,.65,0,.022,.022,1.3,0xb57a44)
  box(broom,0,.135,0,.44,.078,.115,0x466354)
  for (let i=-5;i<=5;i++) box(broom,.039*i,.062,0,.037,.12,.095,i%2?0xd59a50:0xe7b968,.008)
  const can = group(scene,0,0,0)
  cylinder(can,0,.07,0,.095,.095,.14,0x77968b)
  cylinder(can,.12,.13,.01,.022,.037,.20,0x77968b).rotation.z=-1
  cylinder(can,.20,.18,0,.038,.038,.028,0xcaac79).rotation.z=-1
  const handle = new T.Mesh(new T.TorusGeometry(.079,.014,8,20,Math.PI*1.5),new T.MeshStandardMaterial({color:0x77968b}))
  handle.rotation.y=Math.PI/2
  handle.position.set(-.09,.11,0)
  can.add(handle)
  function hide() { broom.visible = can.visible = false }
  hide()
  return {
    hide,
    show(root:T.Group, point:{x:number;z:number}, watering:boolean, swing:number) {
      hide()
      if (watering) {
        can.position.copy(new T.Vector3(.23,.74,.24).applyQuaternion(root.quaternion).add(root.position))
        can.quaternion.copy(root.quaternion)
        can.rotateZ(-.45-.12*swing)
        can.visible=true
      } else {
        const yaw=Math.atan2(point.x-root.position.x,point.z-root.position.z), offset=swing*.34
        broom.position.set(point.x+offset*Math.cos(yaw),.025,point.z-offset*Math.sin(yaw))
        const hand=new T.Vector3(.04,.84,.29).applyQuaternion(root.quaternion).add(root.position)
        broom.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),hand.sub(broom.position).normalize())
        broom.rotateY(yaw)
        broom.visible=true
      }
    },
    dispose() { broom.removeFromParent(); can.removeFromParent(); handle.geometry.dispose(); handle.material.dispose() }
  }
}
