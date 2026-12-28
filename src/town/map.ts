import * as T from 'three'
import { frameTown } from './camera.ts'
import { createWalk } from './walk.ts'
import { floorHeight } from './paths.ts'
import { townLook, type TownLook } from './events/calendar.ts'
import { makeStreet, places, type Place } from './street.ts'
import { rows, rowsCovering, type RowId, type RentalBusiness, type RentalLot } from './layout.ts'
import { placeAt } from './hits.ts'
import type { Look } from '../content/wardrobe.ts'
import type { Interior, Spot } from './interior.ts'

// Draw the same landmarks as a printed map. Trace breaks in depth, then lay
// bands of pigment and fine paper grain over the lighter, higher view.
function printPass() {
  const target = new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1) })
  const pixel = new T.Vector2()
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { image: { value: target.texture }, depths: { value: target.depthTexture }, pixel: { value: pixel } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }',
      fragmentShader: `
      varying vec2 v;
      uniform sampler2D image, depths;
      uniform vec2 pixel;
      float gap(vec2 offset) {
        return abs(texture2D(depths,v).x - texture2D(depths,v + pixel*offset).x);
      }
      void main(){
        vec3 c = texture2D(image,v).rgb;
        float ink = smoothstep(.0014,.007, max(max(gap(vec2(1.,0.)),gap(vec2(0.,1.))),
                                                max(gap(vec2(-1.,0.)),gap(vec2(0.,-1.)))));
        float noise = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.0058388)))) - .5;
        c = mix(c, floor(c*9.+.5)/9.,.42);
        c = mix(c,vec3(1.,.855,.615),.16);
        c = mix(c,vec3(.12,.057,.046),ink*.79);
        gl_FragColor = vec4(c + noise*.055,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  return { target, pixel, quad }
}

export function createMap(
  canvas: HTMLCanvasElement,
  pins: Record<Place, HTMLButtonElement>,
  visit: (key: Place | null) => void,
  fastTravel: (key: Place) => void,
  nearChanged: (key: Place | null) => void,
  ownerLook?: Look,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 110)
  const print = printPass()
  const street = makeStreet(scene)
  let look = townLook(Date.now())
  street.decorate(look)
  const walk = createWalk(scene, nearChanged, ownerLook)
  const sky = new T.HemisphereLight()
  const sun = new T.DirectionalLight()
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, near: 0.2, far: 61 })
  sun.shadow.normalBias = 0.028
  sun.shadow.bias = -0.00025
  sun.shadow.radius = 3
  scene.add(sun.target)
  const lanterns = [-7, 0, 6].map((x) => {
    const light = new T.PointLight('#ff9c42', 0, 6, 1.45)
    light.position.set(x, 2, 2.12)
    return light
  })
  scene.add(sky, sun, ...lanterns)
  const horizon = new T.Color()
  scene.background = horizon
  // The haze starts past the back row (about 55 units from the camera in the map view) and hides the far blocks.
  scene.fog = new T.Fog('#ffdcb7', 58, 80)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let room: Interior | null = null,
    held = () => false,
    selected: Place | null = null,
    onFoot = true,
    inside = false,
    illustrated = false,
    night = false,
    // How far evening has come, 0 to 1; `night` is its second half, when the sun swings round.
    dusk = 0,
    dirty = true,
    // The owner moved, or the view is still easing after them, on the last frame drawn.
    gliding = false
  const keys = Object.keys(places) as Place[]
  const point = new T.Vector3()
  let last = 0,
    width = 0,
    height = 0,
    // The camera's centre along the street and the depth it follows, and the stretch the static sun shadow covers.
    focus = 0,
    depth = 2.5,
    shadowX = 0,
    shadowZ = 0,
    shadowHalf = 0
  // How opaque each row is drawn: a row standing between the camera and the owner fades so they stay in sight.
  const rowIds = Object.keys(rows) as RowId[]
  const shown = Object.fromEntries(rowIds.map(id => [id, 1])) as Record<RowId, number>
  /** Ease every row towards its wanted opacity; true while any row is still changing. */
  function fadeRows(dt: number) {
    // Only the map views show every row whole: on foot the row stays faded while a place's card is open too.
    const covering = onFoot ? rowsCovering(walk.position) : []
    let changing = false
    for (const id of rowIds) {
      const want = covering.includes(id) ? 0.25 : 1,
        was = shown[id]
      if (was === want) continue
      const step = reduced.matches ? 1 : Math.min(1, dt * 6)
      shown[id] = Math.abs(want - was) < 0.01 ? want : was + (want - was) * step
      for (const material of street.rows[id].materials) {
        const transparent = shown[id] < 1
        if (material.transparent !== transparent) {
          material.transparent = transparent
          material.needsUpdate = true
        }
        material.opacity = shown[id]
      }
      changing = true
    }
    return changing
  }
  function placeSun() {
    sun.position.set((night ? 12 : -12) + shadowX, 19, 10 + shadowZ)
    sun.target.position.set(shadowX, 0, shadowZ)
  }
  function frame() {
    const view = frameTown(camera, width, height, focus, !onFoot, depth)
    focus = view.x
    // The sun's shadow map is drawn once, so redraw it only when the view moves to a new 4-unit step.
    // Its box is centred on the street when the view shows the whole park (depth 5.05), and follows the view down.
    const x = Math.round(view.x / 4) * 4,
      z = Math.round((view.z - 5.05) / 4) * 4,
      half = view.span / 2 + 8
    if (x !== shadowX || z !== shadowZ || half !== shadowHalf) {
      shadowX = x
      shadowZ = z
      shadowHalf = half
      Object.assign(sun.shadow.camera, { left: -half, right: half, top: Math.max(17, half), bottom: -Math.max(17, half) })
      sun.shadow.camera.updateProjectionMatrix()
      placeSun()
      renderer.shadowMap.needsUpdate = true
    }
    for (const key of keys) {
      const { x, y, z, row } = places[key]
      point.set(x, y, z).project(camera)
      const pin = pins[key]
      pin.style.visibility = Math.abs(point.x) <= 0.97 && Math.abs(point.y) <= 1 ? '' : 'hidden'
      pin.style.left = ((point.x + 1) * width) / 2 + 'px'
      // On short screens keep the middle pins below the back row even when both reach the header.
      const top = width > 760 && height > 520 ? 140 : 99
      pin.style.top = Math.max(row === 'middle' ? top + 52 : top, ((1 - point.y) * height) / 2) + 'px'
    }
    dirty = true
  }
  const mix = (day: string, dark: string, target: T.Color) => target.lerpColors(new T.Color(day), new T.Color(dark), dusk)
  /** Light the town for `value`: false or 0 is day, true or 1 is night, and anything between is the evening fade. */
  function lighting(value: boolean | number) {
    dusk = Math.min(1, Math.max(0, Number(value)))
    night = dusk >= 0.5
    street.lighting(dusk)
    const cloudy = look === 'Rainy season'
    mix(cloudy ? '#e3f6ff' : '#fffaef', look === 'Halloween' ? '#bc91f9' : '#9896ff', sky.color)
    mix('#ffd5b9', '#a95d78', sky.groundColor)
    sky.intensity = 1.69 + (0.84 - 1.69) * dusk
    mix(cloudy ? '#edfaff' : '#fff0da', look === 'Tết 2027' ? '#ffbf92' : '#a0a5ff', sun.color)
    sun.intensity = 2.02 + (1.34 - 2.02) * dusk
    placeSun()
    lanterns.forEach((light) => (light.intensity = 9 * dusk))
    room?.lighting(dusk)
    mix(cloudy ? '#c8e1e8' : '#ffe4c2', '#554672', scene.fog!.color)
    horizon.copy(scene.fog!.color)
    renderer.shadowMap.needsUpdate = dirty = true
  }
  lighting(0)
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio, 1600 / width, 1600 / height))
    renderer.setSize(width, height, false)
    print.target.setSize(canvas.width, canvas.height)
    print.pixel.set(1.15 / canvas.width, 1.15 / canvas.height)
    room?.resize(width, height)
    frame()
  }
  focus = walk.position.x
  depth = walk.position.z
  resize()
  window.addEventListener('resize', resize)
  reduced.addEventListener('change', () => {
    dirty = true
  })

  function draw(now: number) {
    requestAnimationFrame(draw)
    if (inside) return
    // Inside a store the room replaces the street and redraws every frame. Its shadow map is static, like the
    // street's: drawn on entering and when the light changes, while the figures stand on contact shadows.
    if (room) {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      room.step(dt, held())
      renderer.render(room.scene, room.camera)
      return
    }
    const active = onFoot && !selected
    // A quiet street draws at most 40 frames a second (30 on a 60 Hz screen, which skips every other refresh). While
    // the owner walks or the view glides after them, every refresh gets a frame: a capped pan ran at half the stores'
    // rate on 60 Hz, and at uneven gaps on 120 or 144 Hz, so the whole street visibly stepped.
    if (!dirty && !gliding && now - last < 1000 / 40) return
    if (!active && !dirty && reduced.matches) return
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    const before = { x: walk.position.x, z: walk.position.z }
    if (active) walk.step(dt)
    gliding = false
    if (onFoot) {
      // Ease the view after the owner; reduced motion and fast travel's long jumps cut straight there.
      const { x, z } = walk.position,
        gap = Math.hypot(x - focus, z - depth)
      gliding = x !== before.x || z !== before.z
      if (gap > 0.01) {
        const ease = reduced.matches || gap > 12 ? 1 : Math.min(1, dt * 5)
        const was = { focus, depth }
        focus += (x - focus) * ease
        depth += (z - depth) * ease
        frame()
        // Count only real view movement: near either end of the street frameTown holds the view short of the owner,
        // so the gap never closes while the picture stands still.
        if (Math.abs(focus - was.focus) > 1e-4 || Math.abs(depth - was.depth) > 1e-4) gliding = true
      }
    }
    // A row fading in or out keeps the frames coming until it settles.
    if (fadeRows(dt)) gliding = true
    dirty = false
    const t = reduced.matches ? 0 : now * 0.00042
    street.boat.position.set(-1.78 + Math.sin(t * 0.57) * 2.52, -0.53 + 0.034 * Math.sin(t * 3), 6.2)
    street.boat.rotation.z = 0.03 * Math.cos(t * 2)
    if (illustrated) renderer.setRenderTarget(print.target)
    renderer.render(scene, camera)
    if (illustrated) {
      renderer.setRenderTarget(null)
      renderer.render(print.quad, camera)
    }
  }
  requestAnimationFrame(draw)
  const ray = new T.Raycaster()
  function hit(e: MouseEvent) {
    if (selected) return null
    ray.setFromCamera(new T.Vector2((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2), camera)
    // On foot a click passes through a faded row to the ground behind it (hits.ts).
    return placeAt(ray.ray, onFoot ? walk.position : null)
  }
  const floor = new T.Plane(new T.Vector3(0, 1, 0), 0)
  function pointOnStreet(e: MouseEvent) {
    ray.setFromCamera(new T.Vector2((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2), camera)
    floor.constant = 0
    const p = ray.ray.intersectPlane(floor, point)
    if (!p) return
    // Correct the projected point for the arch of the bridge.
    floor.constant = -floorHeight(p)
    ray.ray.intersectPlane(floor, p)
    walk.walkTo({ x: p.x, z: p.z })
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  // In the map views a sideways drag pans along the town, so narrow screens can reach every building. All three rows
  // always fit the map's height (camera.ts), so there is nothing to pan north or south.
  let drag: { x: number; focus: number; moved: boolean } | null = null
  // Inside a store every pointer goes to the room first, so a tap never reaches a street building behind it.
  const ndc = (e: MouseEvent): [number, number] => [(e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2]
  let act: (spot: Spot) => void = () => {}
  // At midnight the owner walks home on their own: clicks and taps on the street and in rooms do nothing.
  let locked = false
  canvas.onpointerdown = (e) => {
    if (locked) return
    if (room) {
      if (e.button === 2 && !held()) room.click(...ndc(e))
      drag = null
      return
    }
    if (e.button === 2 && onFoot && !selected) pointOnStreet(e)
    // A touch drag may end without a click, so every new press starts fresh.
    drag = e.button === 0 && !onFoot ? { x: e.clientX, focus, moved: false } : null
  }
  canvas.onpointerup = canvas.onpointercancel = () => {
    if (drag && !drag.moved) drag = null
  }
  canvas.onclick = (e) => {
    if (locked) return
    if (room) {
      const spot = held() ? null : room.click(...ndc(e))
      if (spot) act(spot)
      return
    }
    const dragged = drag?.moved
    drag = null
    if (dragged) return
    if (selected) return visit(null)
    const key = hit(e)
    if (!onFoot) {
      if (key) fastTravel(key)
    } else if (key && key !== 'park') {
      if (walk.near === key) visit(key)
      else walk.approach(key)
    } else pointOnStreet(e)
  }
  canvas.onpointermove = (e) => {
    if (locked) {
      canvas.style.cursor = ''
      return
    }
    if (room) {
      canvas.style.cursor = !held() && room.hover(...ndc(e)) ? 'pointer' : ''
      return
    }
    if (drag && e.buttons & 1) {
      const dx = e.clientX - drag.x
      if (Math.abs(dx) > 6) drag.moved = true
      if (drag.moved) {
        focus = drag.focus - (dx * (camera.right - camera.left)) / width
        frame()
        return
      }
    }
    canvas.style.cursor = selected || hit(e) ? 'pointer' : ''
  }
  return {
    lighting,
    setLook(next: TownLook) {
      if (look === next) return
      look = next
      street.decorate(look)
      lighting(dusk)
    },
    walk,
    /** The x the view is centred on. */
    get focus() {
      return focus
    },
    /**
     * Show a store's room in place of the street. `act` runs for a click on the shopkeeper or the doorway once the
     * owner stands there; `still` is true while talking or shopping, when the owner stays put and clicks do nothing.
     */
    /** Ignore the pointer on the street and in rooms (the midnight walk home), or listen again. */
    lock(value: boolean) {
      locked = value
    },
    enterRoom(next: Interior, onAct: (spot: Spot) => void, still: () => boolean, at: 'door' | 'bed' = 'door') {
      walk.stop()
      room = next
      act = onAct
      held = still
      room.resize(width, height)
      room.lighting(dusk)
      room.enter(at)
      renderer.shadowMap.needsUpdate = true
    },
    leaveRoom() {
      room?.stop()
      room = null
      held = () => false
      canvas.style.cursor = ''
      renderer.shadowMap.needsUpdate = dirty = true
    },
    get room() {
      return room
    },
    interior(value: boolean) {
      walk.stop()
      inside = value
      dirty = true
    },
    select(key: Place | null) {
      walk.stop()
      selected = key
      dirty = true
    },
    style(style: 'walk' | 'model' | 'paper') {
      walk.stop()
      onFoot = style === 'walk'
      illustrated = style === 'paper'
      // The map views show the whole street; walking returns to the owner.
      if (onFoot) ({ x: focus, z: depth } = walk.position)
      frame()
    },
    setShop(lot: RentalLot, business?: RentalBusiness) {
      street.setShop(lot, business)
      renderer.shadowMap.needsUpdate = dirty = true
    },
  }
}
