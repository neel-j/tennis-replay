import * as T from 'three/webgpu'
import { V, mesh, capsule, material, softSpot } from './court'
import { clamp, position, ease, shots } from './rally'

// Articulated figures. Racket targets and footwork are sampled by media time
// so posing a paused frame doesn't depend on the direction of playback.
export function player(scene: T.Scene, p: number) {
  const group = new T.Group()
  scene.add(group)
  const skin = p ? 0xbb734a : 0xeaa174,
    shirt = p ? 0xff2868 : 0x851c48,
    shorts = p ? 0xfff9ec : 0x20405a
  const white = 0xfcfdff,
    hair = p ? 0x261919 : 0x974b31,
    cap = 0x294866
  const dot = (color: number, a: number, b = a, c = a, parent: T.Object3D = group) => {
    const m = mesh(parent, new T.SphereGeometry(1, 14, 11), material(color))
    m.scale.set(a, b, c)
    return m
  }
  const body = capsule(group, shirt, 0.172, 0.238)
  const hips = dot(shorts, 0.202, 0.145, 0.144)
  const collar = dot(shirt, 0.233, 0.123, 0.16)
  const neck = capsule(group, skin, 0.071)
  const head = new T.Group()
  group.add(head)
  dot(skin, 0.114, 0.145, 0.122, head)
  dot(skin, 0.022, 0.031, 0.034, head).position.set(0, -0.013, -0.115)
  dot(hair, 0.125, 0.118, 0.125, head).position.set(0, 0.063, 0.024)
  for (const k of [-1, 1]) {
    dot(skin, 0.025, 0.037, 0.021, head).position.set(0.112 * k, 0, 0.01)
    dot(hair, 0.011, 0.008, 0.008, head).position.set(0.048 * k, 0.015, -0.112)
  }
  if (!p) {
    dot(cap, 0.135, 0.099, 0.145, head).position.set(0, 0.097, 0)
    dot(cap, 0.13, 0.014, 0.108, head).position.set(0, 0.08, -0.124)
  }
  const racket = new T.Group()
  group.add(racket)
  // Origin is the centre of the strings. Local -Y points down the handle.
  const rim = mesh(racket, new T.TorusGeometry(0.161, 0.014, 8, 42), material(p ? 0x487780 : 0x102035))
  rim.scale.y = 1.27
  const stringPts = []
  for (let i = -6; i <= 6; i++) {
    const x = 0.023 * i,
      z = Math.sqrt(0.16 ** 2 - x * x)
    stringPts.push(x, z * 1.26, 0, x, -z * 1.26, 0, z, x * 1.26, 0, -z, x * 1.26, 0)
  }
  const strings = new T.BufferGeometry()
  strings.setAttribute('position', new T.Float32BufferAttribute(stringPts, 3))
  racket.add(
    new T.LineSegments(
      strings,
      new T.LineBasicMaterial({ color: 0xe3eced, transparent: true, opacity: 0.55 }),
    ),
  )
  for (const k of [-1, 1])
    capsule(racket, 0x142337, 0.012)(new V(k * 0.092, -0.17, 0), new V(0, -0.332, 0))
  capsule(racket, white, 0.022)(new V(0, -0.32, 0), new V(0, -0.524, 0))
  const shadow = softSpot(scene, 1.4)
  const limbs = [-1, 1].map((k) => ({
    k,
    shoulder: dot(shirt, 0.097),
    sleeve: capsule(group, shirt, 0.099, 0.081),
    arm: capsule(group, skin, 0.072, 0.057),
    forearm: capsule(group, skin, 0.059, 0.039),
    elbow: dot(skin, 0.057),
    hand: dot(skin, 0.055, 0.069, 0.055),
    band: capsule(group, p ? white : cap, 0.047),
    thigh: capsule(group, skin, 0.103, 0.068),
    pant: capsule(group, shorts, 0.125, 0.109),
    knee: dot(skin, 0.069),
    calf: capsule(group, skin, 0.073, 0.038),
    sock: capsule(group, white, 0.057, 0.049),
    foot: dot(white, 0.078, 0.069, 0.162),
    sole: dot(p ? 0xf4e1ba : 0xaed4e3, 0.079, 0.027, 0.165),
  }))
  const sign = p ? -1 : 1
  const contacts = shots.filter((_, i) => i % 2 === p)
  const down = new V(0, 1, 0)
  // Use integrated court distance for the stride phase, even during scrubs.
  const step = [0]
  for (let f = 1; f <= 1966; f++) {
    const a = position((f - 1) / 60, p),
      b = position(f / 60, p)
    step.push(step[f - 1] + Math.hypot(a.x - b.x, a.z - b.z) * 2.3)
  }
  return (t: number) => {
    const { x, z } = position(t, p)
    const a = position(t - 0.08, p),
      b = position(t + 0.08, p)
    const vel = new V(b.x - a.x, 0, b.z - a.z).multiplyScalar(6.25)
    const speed = clamp(vel.length() / 4.7),
      dir = vel.normalize()
    const f = Math.min(1965, t * 60),
      phase = T.MathUtils.lerp(step[Math.floor(f)], step[Math.ceil(f)], f % 1)
    const s = contacts.reduce((a, b) => (Math.abs(a.t - t) < Math.abs(b.t - t) ? a : b))
    const dt = t - s.t,
      side = s.side
    const swing = ease(1 - Math.abs(dt) / 0.47)
    const service = p === 0 ? 1 - ease(t / 0.45) : 0
    const dive = p ? ease((t - 31.52) / 0.47) : 0
    const slide = p ? Math.exp(-(((t - 23.84) / 0.29) ** 2)) : 0
    const lunge = clamp((1.15 - s.y) * 1.15 + 0.18) * swing
    const up = p ? 0 : ease((t - 32) / 0.49)
    const forward = new V(0, 0, -sign)
    const right = new V(sign, 0, 0)
    const y =
      0.886 - 0.236 * lunge - 0.37 * slide + 0.058 * speed * Math.abs(Math.sin(phase)) + 0.16 * service
    const hip = new V(x, y, z).addScaledVector(dir, -0.075 * speed)
    hip.lerp(new V(x - 0.13, 0.205 + 0.46 * Math.sin(dive * Math.PI), z), dive)
    hips.position.copy(hip)
    const chest = hip
      .clone()
      .add(
        new V(
          side * swing * 0.132,
          0.503 - lunge * 0.092 - service * 0.15,
          -sign * (0.116 + lunge * 0.17 + service * 0.22),
        ),
      )
      .addScaledVector(dir, 0.092 * speed)
    chest.lerp(hip.clone().add(new V(0.49, 0, 0.15)), dive)
    body(hip, chest)
    collar.position.copy(chest)
    const chin = chest.clone().add(new V(0.23 * dive, 0.229 * (1 - dive), -0.075 * sign))
    head.position.copy(chin)
    neck(chest, chin)
    head.rotation.set(
      -0.08 - swing * 0.18,
      (p ? Math.PI : 0) - side * sign * swing * 0.58,
      -1.4 * dive,
      'YXZ',
    )
    // The first frame shows a follow-through, not a racket contact.
    // Keep the backswing relative to the player as they run into a shot.
    const plant = position(s.t, p)
    const target = s === shots[0] ? new V(-0.45, 1.02, -0.3) : new V(s.x - plant.x, s.y, s.z - plant.z)
    const ready = new V(0.11 * sign, 1.36, -0.78 * sign)
    const wind = clamp(-dt / 0.3),
      follow = clamp(dt / 0.31)
    const stroke = target
      .clone()
      .add(
        new V(
          -side * (follow * 1.56 + wind * 0.36),
          wind * 0.49 + follow * 0.77,
          sign * (wind * 0.93 - follow * 0.32),
        ),
      )
    if (dt < 0) stroke.y += 0.16 * Math.sin(wind * Math.PI)
    const center = ready.lerp(stroke, ease(1 - Math.abs(dt) / 0.61))
    center.lerp(new V(-0.55, 1.01, -0.34), service)
    center.lerp(new V(0.85, 1.97, -0.13), up)
    center.lerp(new V(1.68, 0.23, 0.36), dive)
    center.x += x
    center.z += z
    const handDir = new V(0.1, 0.89, -0.45).lerp(
      new V(side, 0.12 + wind * 0.44 + follow * 1.3, sign * (wind - 0.29)),
      swing,
    )
    handDir
      .lerp(new V(-0.8, -0.6, 0), service)
      .lerp(new V(0.86, 0.49, 0), up)
      .lerp(new V(1, 0, 0), dive)
      .normalize()
    // Turn the strings toward the outstretched arm and limit the reach
    // of the wrist when blending a running step with the stroke.
    const shoulderAt = (k: number) => {
      const a = chest.clone().addScaledVector(right, k * 0.203 * (1 - dive))
      a.z += k * 0.19 * side * swing + k * 0.173 * dive
      return a
    }
    const pivot = shoulderAt(1)
    const line = center.clone().sub(pivot)
    handDir.lerp(line.clone().normalize(), ease((line.length() - 0.78) / 0.38)).normalize()
    const grip = center.clone().addScaledVector(handDir, -0.44)
    const extra = Math.max(0, grip.distanceTo(pivot) - 0.76)
    if (extra > 0) {
      const correction = grip.clone().sub(pivot).setLength(extra)
      const keep = swing ** 6
      grip.addScaledVector(correction, keep - 1)
      center.addScaledVector(correction, keep - 1)
      pivot.addScaledVector(correction, keep)
    }
    racket.position.copy(center)
    const normal = new V().crossVectors(handDir, forward).normalize()
    racket.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(normal, handDir, new V().crossVectors(normal, handDir)),
    )
    for (const l of limbs) {
      const k = l.k
      const shoulder = k === 1 ? pivot : shoulderAt(k)
      const hand =
        k === 1 ? grip : chest.clone().addScaledVector(right, -0.33).addScaledVector(forward, 0.51)
      if (k < 0) {
        hand.y -= 0.14
        hand.lerp(
          grip.clone().addScaledVector(handDir, 0.09),
          side === -sign && s.name !== 'Backhand slice' ? swing : 0,
        )
        hand.addScaledVector(right, -swing * 0.16)
        hand.lerp(new V(x + 0.46, 1.58, z), service)
        hand.lerp(new V(x + 0.71, 0.14, z - 0.23), dive)
        hand.sub(shoulder).clampLength(0, 0.77).add(shoulder)
      }
      const elbow = shoulder.clone().lerp(hand, 0.52)
      elbow.y -=
        Math.sqrt(Math.max(0.004, 0.34 ** 2 - shoulder.distanceToSquared(hand) / 4)) * (1 - dive)
      elbow.addScaledVector(right, k * 0.09)
      l.shoulder.position.copy(shoulder)
      l.hand.position.copy(hand)
      l.elbow.position.copy(elbow)
      l.arm(shoulder, elbow)
      l.sleeve(shoulder, shoulder.clone().lerp(elbow, 0.56))
      l.forearm(elbow, hand)
      l.band(elbow.clone().lerp(hand, 0.58), elbow.clone().lerp(hand, 0.82))
      const thigh = hip.clone().addScaledVector(right, k * 0.108)
      const stride = Math.sin(phase) * k * speed
      const foot = new V(x, 0.087, z)
        .addScaledVector(right, k * (0.333 - 0.167 * speed + 0.31 * lunge + 0.17 * slide))
        .addScaledVector(dir, stride * 0.503)
      foot.y +=
        Math.max(0, Math.cos(phase) * k) * 0.33 * speed * (1 - lunge) + service * (k === 1 ? 0.49 : 0.13)
      foot.lerp(
        new V(x - 0.94, 0.13 + 0.5 * Math.sin(dive * Math.PI) + 0.12 * (1 + k), z + 0.22 * k - 0.15),
        dive,
      )
      const knee = thigh
        .clone()
        .lerp(foot, 0.5)
        .addScaledVector(
          forward,
          Math.sqrt(Math.max(0.003, 0.437 ** 2 - thigh.distanceToSquared(foot) / 4)),
        )
      knee.y = Math.max(0.11, knee.y)
      l.thigh(thigh, knee)
      l.pant(thigh, thigh.clone().lerp(knee, 0.55))
      l.calf(knee, foot)
      l.knee.position.copy(knee)
      l.sock(knee.clone().lerp(foot, 0.55), foot)
      l.foot.position.copy(foot).addScaledVector(forward, 0.051)
      l.foot.rotation.y = l.sole.rotation.y = -0.23 * k + 0.9 * dive
      l.sole.position.copy(l.foot.position).addScaledVector(down, -0.046)
    }
    shadow.position.set(x, 0.016, z)
  }
}
