import * as T from 'three/webgpu'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { V, court, mesh, softSpot } from './court'
import { player } from './player'
import { ballAt, shots, shotAt, position, clamp, duration, ease } from './rally'

export async function createScene(canvas: HTMLCanvasElement) {
  const scene = new T.Scene()
  const renderer = new T.WebGPURenderer({ canvas, antialias: true, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  await renderer.init()
  canvas.dataset.backend = renderer.backend.constructor.name
  const camera = new T.PerspectiveCamera(31, 1, 0.1, 300)
  const controls = new OrbitControls(camera, canvas)
  controls.maxPolarAngle = Math.PI * 0.458
  controls.rotateSpeed = 0.6
  controls.minDistance = 3
  controls.maxDistance = 160
  controls.screenSpacePanning = false
  controls.zoomToCursor = true
  controls.zoomSpeed = 0.86
  const views = [new V(1, 0.76, 0.46), new V(1, 500, 0), new V(1, 0.39, 0), new V(0, 0.43, 1)]
  let mode = 0,
    dirty = true,
    trail = true,
    active = -1,
    last = -1
  let flight: ((now: number) => boolean) | undefined
  controls.addEventListener('change', () => {
    dirty = true
  })
  controls.addEventListener('start', () => {
    flight = undefined
  })
  function setView(index: number, instant = false) {
    mode = index
    const dir = views[index].clone().normalize()
    if (camera.aspect < 1.1 && index === 1) dir.set(0, 1, 0.0005).normalize()
    if (camera.aspect < 1.1 && index === 0) dir.set(0.32, 0.94, 1).normalize()
    const start = camera.position.clone().sub(controls.target)
    const target = controls.target.clone()
    // Keep the orbit pivot on the court. Frame the slab with lens shift
    // instead of moving the pivot below ground at oblique angles.
    const center = new V(0, 0.36, 0)
    const startOffset = camera.view?.offsetY ?? 0
    let offset = 0
    const right = new V().crossVectors(camera.up, dir).normalize()
    const up = new V().crossVectors(dir, right)
    const tan = Math.tan((camera.fov * Math.PI) / 360)
    // Fit the projected corners, accounting for perspective foreshortening
    // and keeping the controls clear of the near baseline.
    const corners = []
    for (const x of [-9.1, 9.1])
      for (const z of [-18.1, 18.1]) {
        const pt = new V(x, -0.5, z).sub(center)
        corners.push([pt.dot(right), pt.dot(up), pt.dot(dir)])
      }
    const pad = Math.min(0.21, 63 / canvas.clientHeight)
    let lo = 20.5,
      d = 160
    for (let i = 0; i < 24; i++) {
      const r = (lo + d) / 2
      let low = -Infinity,
        high = Infinity,
        wide = true
      for (const [x, y, depth] of corners) {
        const half = (r - depth) * tan
        low = Math.max(low, -1 + 2 * pad - y / half)
        high = Math.min(high, 0.86 - y / half)
        if (Math.abs(x) > half * camera.aspect * 0.93) wide = false
      }
      if (low > high || !wide) lo = r
      else {
        d = r
        offset = ((low + high) * canvas.clientHeight) / 4
      }
    }
    const initial = new T.Spherical().setFromVector3(start)
    const final = new T.Spherical().setFromVector3(dir.multiplyScalar(d))
    const time = performance.now()
    const apply = (now: number) => {
      const u = instant ? 1 : ease((now - time) / 530)
      const angle =
        T.MathUtils.euclideanModulo(final.theta - initial.theta + Math.PI, 2 * Math.PI) - Math.PI
      const { clientWidth: w, clientHeight: h } = canvas
      camera.setViewOffset(w, h, 0, T.MathUtils.lerp(startOffset, offset, u), w, h)
      controls.target.lerpVectors(target, center, u)
      camera.position
        .setFromSphericalCoords(
          T.MathUtils.lerp(initial.radius, d, u),
          T.MathUtils.lerp(initial.phi, final.phi, u),
          initial.theta + angle * u,
        )
        .add(controls.target)
      controls.update()
      dirty = true
      return u < 1
    }
    flight = apply(time) ? apply : undefined
  }
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    setView(mode, true)
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  court(scene)
  const players = [player(scene, 0), player(scene, 1)]
  const labels = ['Sinner', 'Alcaraz'].map((name) => {
    const el = document.createElement('span')
    el.className = 'player'
    el.textContent = name
    canvas.parentElement!.append(el)
    return el
  })
  const orb = mesh(
    scene,
    new T.SphereGeometry(0.119, 24, 16),
    new T.MeshBasicMaterial({ color: 0xefff5a }),
  )
  const glow = softSpot(scene, 1.3, true),
    shade = softSpot(scene, 0.52)
  const mark = mesh(
    scene,
    new T.RingGeometry(0.186, 0.26, 40),
    new T.MeshBasicMaterial({ color: 0xe2ff44, side: T.DoubleSide }),
  )
  mark.rotation.x = -Math.PI / 2
  mark.castShadow = false
  const arcs = new T.Group()
  scene.add(arcs)
  const main = new T.MeshBasicMaterial({ color: 0xe2ff45 })
  const halo = new T.MeshBasicMaterial({
    color: 0xdcff27,
    opacity: 0.19,
    transparent: true,
    depthWrite: false,
  })
  function drawArc(index: number) {
    arcs.children.forEach((a) => (a as T.Mesh).geometry.dispose())
    arcs.clear()
    const shot = shots[index],
      end = shots[index + 1]?.t ?? duration
    const bounce = ballAt(shot.bounce)
    mark.position.set(bounce.x, 0.013, bounce.z)
    for (const [a, b] of [
      [shot.t, shot.bounce],
      [shot.bounce, end],
    ]) {
      const points = Array.from({ length: 65 }, (_, i) => {
        const { x, y, z } = ballAt(a + ((b - a) * i) / 64)
        return new V(x, y, z)
      })
      // Repeated video frames must not produce zero-length tangents.
      const unique = points.filter((v, i) => i === 0 || v.distanceToSquared(points[i - 1]) > 1e-9)
      const curve = new T.CatmullRomCurve3(unique)
      for (const bright of [false, true]) {
        const tube = mesh(
          arcs,
          new T.TubeGeometry(curve, 96, bright ? 0.031 : 0.081, 6),
          bright ? main : halo,
        )
        tube.castShadow = false
      }
    }
  }
  return {
    camera,
    setView,
    zoom(scale: number) {
      flight = undefined
      const offset = camera.position.clone().sub(controls.target)
      camera.position.copy(controls.target).add(offset.setLength(clamp(offset.length() * scale, 3, 160)))
      controls.update()
    },
    trail(on: boolean) {
      trail = on
      dirty = true
    },
    draw(t: number) {
      if (flight && !flight(performance.now())) flight = undefined
      if (t === last && !dirty) return
      dirty = false
      last = t
      players.forEach((p) => p(t))
      const { x, y, z } = ballAt(t),
        index = shotAt(t)
      orb.position.set(x, y, z)
      const scale = clamp(camera.position.distanceTo(orb.position) / 39, 0.3, 2.2)
      orb.scale.setScalar(scale)
      glow.scale.setScalar(scale)
      glow.quaternion.copy(camera.quaternion)
      glow.position.copy(orb.position)
      shade.position.set(x, 0.014, z)
      if (index !== active) {
        drawArc(index)
        active = index
      }
      mark.visible = arcs.visible = trail
      renderer.render(scene, camera)
      labels.forEach((label, p) => {
        const player = position(t, p)
        const pt = new V(player.x, 2.12, player.z).project(camera)
        label.hidden =
          pt.z > 1 || canvas.clientWidth < 530 || camera.position.distanceTo(controls.target) < 18
        label.style.left = (1 + pt.x) * 50 + '%'
        label.style.top = (1 - pt.y) * 50 + '%'
      })
    },
  }
}
