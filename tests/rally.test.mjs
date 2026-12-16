import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import centers from '../src/center.json' with { type: 'json' }
import { duration, shots, ballAt, position, project, shotAt, fps } from '../src/rally.ts'

test('one bounce per shot and no penetration through the net or court', () => {
  assert.equal(shots.length, 25)
  for (const [index, shot] of shots.entries()) {
    const end = shots[index + 1]?.t ?? duration
    assert.equal(shotAt(shot.t), index)
    assert(shot.t < shot.bounce && shot.bounce < end)
    const bounce = ballAt(shot.bounce)
    assert(Math.abs(bounce.x) < 4.115 && Math.abs(bounce.z) < 11.885)
    assert(Math.abs(bounce.y - 0.0335) < 0.001)
    assert(shot.z * bounce.z < 0)
    let crosses = 0
    for (let t = shot.t; t < end; t += 1 / 600) {
      const q = ballAt(t)
      assert(q.y >= 0.033)
      if (q.z * ballAt(t + 1 / 600).z < 0) {
        crosses++
        assert(q.y > 0.914 + 0.156 * (q.x / 6.4) ** 2 + 0.0335)
      }
    }
    assert.equal(crosses, 1)
  }
})
test('players stay on their own ends and remain within reach at impact', () => {
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i],
      p = position(s.t, i % 2)
    assert(p.z * s.z > 0)
    // The opening video frame follows serve contact.
    if (i) assert(Math.hypot(s.x - p.x, s.z - p.z) < 1.5)
  }
})
test('calibrated projection agrees with selected in-fit ball detections', () => {
  const rows = readFileSync(new URL('observations.csv', import.meta.url), 'utf8')
    .trim()
    .split('\n')
    .slice(1)
  const errors = rows
    .map((row) => {
      const [frame, x, y] = row.split(',').map(Number)
      const p = project(frame / fps)
      return Math.hypot(x + centers[frame] - p.x, y - p.y)
    })
    .sort((a, b) => a - b)
  const quantile = (q) => errors[Math.floor((errors.length - 1) * q)]
  console.log(
    errors.length,
    'image samples. Median and 95th percentile in pixels',
    quantile(0.5),
    quantile(0.95),
  )
  assert(errors.length > 1200)
  assert(quantile(0.5) < 4 && quantile(0.95) < 11)
})
