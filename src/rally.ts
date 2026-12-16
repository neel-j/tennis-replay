import data from './track.json' with { type: 'json' }

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const mix = (a: number, b: number, u: number) => a + (b - a) * u
export const ease = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v))
export const fps = 60
export const duration = data.samples.length / fps
const names = [
  'Serve',
  'Backhand return',
  'Backhand',
  'Backhand',
  'Backhand',
  'Backhand',
  'Forehand',
  'Drop shot',
  'Backhand',
  'Backhand',
  'Forehand pickup',
  'Backhand',
  'Backhand',
  'Backhand',
  'Backhand',
  'Forehand',
  'Backhand',
  'Backhand',
  'Backhand',
  'Forehand',
  'Forehand',
  'Forehand',
  'Backhand slice',
  'Backhand',
  'Passing shot',
]
// Samples in millimetres. +Z points toward the server, +X toward screen right.
function sample(t: number, k: number) {
  const f = clamp(t * fps, 0, data.samples.length - 1),
    i = Math.floor(f)
  return (
    mix(data.samples[i][k], data.samples[Math.min(i + 1, data.samples.length - 1)][k], f - i) * 0.001
  )
}
export const ballAt = (t: number) => ({ x: sample(t, 0), y: sample(t, 1), z: sample(t, 2) })
export const position = (t: number, p: number) => ({ x: sample(t, 3 + 2 * p), z: sample(t, 4 + 2 * p) })
export const shots = data.events.map(([frame, bounce], i) => {
  const t = frame / fps,
    point = ballAt(t)
  return {
    ...point,
    t,
    bounce: bounce / fps,
    name: names[i],
    side: Math.sign(point.x - position(t, i % 2).x),
  }
})
export function shotAt(t: number) {
  let i = 0
  while (i + 1 < shots.length && shots[i + 1].t <= t + 0.00001) i++
  return i
}

import centers from './center.json' with { type: 'json' }
// Project metres onto the cropped 648 x 864 frame. The original broadcast
// is horizontally reframed, so the centre stripe offset changes every frame.
export function project(t: number) {
  const { x, y, z } = ballAt(t)
  const den = 1 - 0.029104428 * z - 0.007475868 * y
  const center = centers[clamp(Math.round(t * fps), 0, centers.length - 1)]
  return { x: center + (x * 71.24995) / den, y: 391.141065 + (16.536909 * z - 69.315175 * y) / den }
}
