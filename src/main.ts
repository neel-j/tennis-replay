import './style.css'
import {
  createElement,
  Box,
  Axis3d,
  RectangleHorizontal,
  PanelTop,
  PanelsTopLeft,
  Video,
  Scan,
  Plus,
  Minus,
  RotateCcw,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat2,
  VolumeX,
  Volume2,
  Maximize,
  Minimize,
  CircleHelp,
  Crosshair,
  ChevronDown,
  X,
  Route,
} from 'lucide'
import { createScene } from './scene'
import { shots, duration, project, shotAt, clamp } from './rally'
import { sound } from './audio'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const video = $<HTMLVideoElement>('video'),
  canvas = $<HTMLCanvasElement>('canvas')
const seek = $<HTMLInputElement>('#seek input'),
  dialog = $<HTMLDialogElement>('dialog')
const icons = {
  cube: Box,
  perspective: Axis3d,
  overhead: PanelsTopLeft,
  side: RectangleHorizontal,
  base: PanelTop,
  video: Video,
  reset: Scan,
  plus: Plus,
  minus: Minus,
  restart: RotateCcw,
  play: Play,
  pause: Pause,
  next: SkipForward,
  prev: SkipBack,
  loop: Repeat2,
  muted: VolumeX,
  sound: Volume2,
  full: Maximize,
  exit: Minimize,
  help: CircleHelp,
  track: Crosshair,
  down: ChevronDown,
  close: X,
  path: Route,
}
function icon(name: keyof typeof icons) {
  const el = createElement(icons[name])
  el.setAttribute('aria-hidden', 'true')
  return el
}
document
  .querySelectorAll<HTMLElement>('i[data-icon]')
  .forEach((i) => i.replaceWith(icon(i.dataset.icon as keyof typeof icons)))
const label = (s: string, txt: string, name: keyof typeof icons, key: string) => {
  $(s).replaceChildren(icon(name))
  $(s).title = txt + ' (' + key + ')'
  $(s).setAttribute('aria-label', txt)
}
function pressed(id: string, on: boolean) {
  $(id).setAttribute('aria-pressed', String(on))
}
const format = (t: number) => '0:' + String(Math.floor(t)).padStart(2, '0')
let scene: Awaited<ReturnType<typeof createScene>> | undefined
let audio: ReturnType<typeof sound> | undefined
let last = -1,
  mode = 0,
  dragging = false,
  resume = false,
  active = -1
let path = true,
  show = true
function jump(t: number) {
  video.currentTime = clamp(t, 0, duration)
  last = -1
}
async function togglePlay() {
  if (!video.paused) {
    video.pause()
    return
  }
  if (video.ended || video.currentTime >= duration - 0.008) jump(0)
  try {
    await video.play()
  } catch (e) {
    if (!(e instanceof DOMException && e.name === 'AbortError'))
      failure('Could not play the video. Reload to retry.')
  }
}
function failure(message: string) {
  $('#status').hidden = false
  $('#status').textContent = message
}
video.onplay = () => label('#play', 'Pause', 'pause', 'Space')
video.onpause = () =>
  label('#play', video.ended ? 'Replay' : 'Play', video.ended ? 'restart' : 'play', 'Space')
video.onerror = () => failure('Video unavailable. Reload to retry.')
$('#play').onclick = video.onclick = togglePlay
$('#restart').onclick = () => jump(0)
$('#prev').onclick = () => jump(shots[Math.max(0, shotAt(video.currentTime) - 1)].t)
$('#next').onclick = () => jump(shots[shotAt(video.currentTime) + 1]?.t ?? duration)
$('#loop').onclick = () => pressed('#loop', (video.loop = !video.loop))
$('#audio').onclick = () => {
  if (!audio) return
  const on = audio.toggle()
  label('#audio', on ? 'Mute' : 'Turn on spatial sound', on ? 'sound' : 'muted', 'M')
}
$('#show').onclick = () => {
  pressed('#show', (show = !show))
  $('#stage').classList.toggle('solo', !show)
}
$('#trail').onclick = () => {
  pressed('#trail', (path = !path))
  scene?.trail(path)
}
$('#compare').onclick = () => {
  const dot = $('#dot')
  dot.hidden = !dot.hidden
  pressed('#compare', !dot.hidden)
}
$('#fullscreen').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen()
  else document.body.classList.toggle('expanded')
}
document.onfullscreenchange = () =>
  label(
    '#fullscreen',
    document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen',
    document.fullscreenElement ? 'exit' : 'full',
    'F',
  )
$('#help').onclick = () => {
  video.pause()
  dialog.showModal()
}
$('#close').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close()
}
const views = Array.from(document.querySelectorAll<HTMLButtonElement>('#views button'))
views.forEach(
  (b, i) =>
    (b.onclick = () => {
      mode = i
      views.forEach((button, j) => button.setAttribute('aria-pressed', String(i === j)))
      scene?.setView(i)
    }),
)
$('#reset').onclick = () => scene?.setView(mode)
$('#plus').onclick = () => scene?.zoom(0.8)
$('#minus').onclick = () => scene?.zoom(1.25)
const speeds = $('#speeds')
function showSpeeds(on: boolean) {
  speeds.hidden = !on
  $('#speed').setAttribute('aria-expanded', String(on))
}
for (const r of [0.25, 0.5, 0.75, 1, 1.5, 2]) {
  const btn = document.createElement('button')
  btn.textContent = r + '×'
  btn.onclick = () => {
    video.playbackRate = r
    $('#speed span').textContent = btn.textContent
    speeds.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)))
    showSpeeds(false)
  }
  btn.setAttribute('aria-pressed', String(r === 1))
  speeds.append(btn)
}
$('#speed').onclick = () => showSpeeds(!!speeds.hidden)
document.addEventListener('click', (e) => {
  if (!$('#rate').contains(e.target as Node)) showSpeeds(false)
})
seek.max = String(duration)
for (const s of shots) {
  const mark = document.createElement('b')
  mark.style.left = (s.t / duration) * 100 + '%'
  $('#marks').append(mark)
}
seek.onpointerdown = () => {
  resume = !video.paused
  dragging = true
  video.pause()
}
function release() {
  if (dragging && resume) void video.play()
  dragging = false
}
window.addEventListener('pointerup', release)
window.addEventListener('pointercancel', release)
seek.oninput = () => jump(seek.valueAsNumber)
seek.onpointermove = (e) => {
  const u = clamp((e.clientX - seek.getBoundingClientRect().left) / seek.clientWidth)
  const tip = $('output')
  tip.hidden = false
  tip.style.left = clamp(u, 0.06, 0.94) * 100 + '%'
  tip.textContent = format(u * duration) + ' · Shot ' + (shotAt(u * duration) + 1)
}
seek.onpointerleave = () => {
  $('output').hidden = true
}
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || dialog.open) return
  const key = e.key.toLowerCase()
  const keys: Record<string, string> = {
    ' ': 'play',
    k: 'play',
    arrowleft: 'prev',
    arrowright: 'next',
    home: 'restart',
    l: 'loop',
    r: 'reset',
    m: 'audio',
    f: 'fullscreen',
    '+': 'plus',
    '=': 'plus',
    '-': 'minus',
    '?': 'help',
  }
  if (keys[key]) {
    e.preventDefault()
    $('#' + keys[key]).click()
  } else if (['1', '2', '3', '4'].includes(key)) views[Number(key) - 1].click()
  else if (key === ',' || key === '.') {
    video.pause()
    jump(video.currentTime + (key === ',' ? -1 : 1) / 60)
  } else if (key === 'escape') showSpeeds(false)
})
let displayed = -1
function render() {
  // Pause and scrub on a media frame boundary. Keep the previous pose
  // while the decoder seeks, instead of showing a new pose over stale video.
  const t =
    video.seeking && displayed >= 0 ? displayed : Math.floor(video.currentTime * 60 + 0.0001) / 60
  displayed = t
  const index = shotAt(t)
  if (t !== last && !video.seeking) {
    if (!dragging && !video.seeking) seek.value = String(t)
    $('#rail').style.setProperty('--progress', (100 * t) / duration + '%')
    $('#now').textContent = format(t)
    if (active !== index) {
      active = index
      $('#num').textContent = String(index + 1).padStart(2, '0')
      $('#name').textContent = index % 2 ? 'Alcaraz' : 'Sinner'
      $('#stroke').textContent = shots[index].name
    }
    if (!video.paused && !video.seeking && last >= 0) audio?.step(last, t)
    placeOverlay(t)
    last = t
  }
  scene?.draw(Math.max(0, t))
  requestAnimationFrame(render)
}
function placeOverlay(t: number) {
  const pt = project(t)
  const scale = Math.min(video.clientHeight / 864, video.clientWidth / 648)
  $('#dot').style.left = video.clientWidth / 2 + (pt.x - 324) * scale + 'px'
  $('#dot').style.top = video.clientHeight / 2 + (pt.y - 432) * scale + 'px'
}
new ResizeObserver(() => placeOverlay(video.currentTime)).observe(video)
render()
createScene(canvas)
  .then((s) => {
    scene = s
    scene.trail(path)
    scene.setView(mode, true)
    audio = sound(scene.camera)
    if (!video.error) $('#status').hidden = true
  })
  .catch((e) => {
    console.error(e)
    failure('3D unavailable. Enable WebGPU or WebGL 2 and reload.')
  })
