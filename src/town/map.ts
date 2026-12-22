import * as T from 'three'
import { frameTown } from './camera.ts'
import { createWalk } from './walk.ts'
import { floorHeight } from './paths.ts'
import { makeStreet, places, type Place } from './street.ts'
import type { Look } from '../content/wardrobe.ts'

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
  look?: Look,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 95)
  const print = printPass()
  const street = makeStreet(scene)
  const walk = createWalk(scene, nearChanged, look)
  const sky = new T.HemisphereLight()
  const sun = new T.DirectionalLight()
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, near: 0.2, far: 61 })
  sun.shadow.normalBias = 0.028
  sun.shadow.bias = -0.00025
  sun.shadow.radius = 3
  const lanterns = [-7, 0, 6].map((x) => {
    const light = new T.PointLight('#ff9c42', 0, 6, 1.45)
    light.position.set(x, 2, 2.12)
    return light
  })
  scene.add(sky, sun, ...lanterns)
  const horizon = new T.Color()
  scene.background = horizon
  scene.fog = new T.Fog('#ffdcb7', 41, 57)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let selected: Place | null = null,
    onFoot = true,
    inside = false,
    illustrated = false,
    dirty = true
  const keys = Object.keys(places) as Place[]
  const point = new T.Vector3()
  let last = 0,
    width = 0,
    height = 0
  function lighting(night: boolean) {
    street.lighting(night)
    sky.color.set(night ? '#9896ff' : '#fffaef')
    sky.groundColor.set(night ? '#a95d78' : '#ffd5b9')
    sky.intensity = night ? 0.84 : 1.69
    sun.color.set(night ? '#a0a5ff' : '#fff0da')
    sun.intensity = night ? 1.34 : 2.02
    sun.position.set(night ? 12 : -12, 19, 10)
    lanterns.forEach((light) => (light.intensity = night ? 9 : 0))
    scene.fog!.color.set(night ? '#554672' : '#ffe4c2')
    horizon.copy(scene.fog!.color)
    renderer.shadowMap.needsUpdate = dirty = true
  }
  lighting(false)
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio, 1600 / width, 1600 / height))
    renderer.setSize(width, height, false)
    print.target.setSize(canvas.width, canvas.height)
    print.pixel.set(1.15 / canvas.width, 1.15 / canvas.height)
    frameTown(camera, width, height)
    for (const key of keys) {
      const { x, y, z } = places[key]
      point.set(x, y, z).project(camera)
      const pin = pins[key]
      pin.style.left = ((point.x + 1) * width) / 2 + 'px'
      pin.style.top = Math.max(width > 760 && height > 520 ? 140 : 99, ((1 - point.y) * height) / 2) + 'px'
    }
    dirty = true
  }
  resize()
  window.addEventListener('resize', resize)
  reduced.addEventListener('change', () => {
    dirty = true
  })

  function draw(now: number) {
    requestAnimationFrame(draw)
    if (inside) return
    const active = onFoot && !selected
    if (!dirty && now - last < 1000 / 40) return
    if (!active && !dirty && reduced.matches) return
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    if (active) walk.step(dt)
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
  // Four simple hit volumes keep pointer moves independent of scenery detail.
  const ray = new T.Raycaster()
  const bounds = keys.map((key) => {
    const { x, y } = places[key]
    return key === 'park'
      ? new T.Box3(new T.Vector3(-10, 0, 8.4), new T.Vector3(11, 1, 22))
      : new T.Box3(new T.Vector3(x - 2.86, 0, -4.9), new T.Vector3(x + 2.86, y - 0.6, key === 'salon' ? 0.68 : -0.14))
  })
  function hit(e: MouseEvent) {
    if (selected) return null
    ray.setFromCamera(new T.Vector2((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2), camera)
    return keys.find((_, i) => ray.ray.intersectsBox(bounds[i])) ?? null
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
  canvas.onpointerdown = (e) => {
    if (e.button === 2 && onFoot && !selected) pointOnStreet(e)
  }
  canvas.onclick = (e) => {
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
    canvas.style.cursor = selected || hit(e) ? 'pointer' : ''
  }
  return {
    lighting,
    walk,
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
      dirty = true
    },
    preview(open: boolean) {
      street.previewSpa(open)
      renderer.shadowMap.needsUpdate = dirty = true
    },
  }
}
