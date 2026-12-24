// Runs in the browser against real React (StrictMode) and real WebGL. Open tests/library.html.
import { Activity, Component, createElement, createRef, StrictMode, Suspense, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import htm from 'htm'
import * as THREE from 'three'
import { Canvas, Controls, element, Primitive, T, useFrame, useLoader, useThree } from 'react-three-lite'

const html = htm.bind(createElement)
const stage = document.getElementById('stage')
const tests = []
const test = (name, run) => tests.push({ name, run })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
// Counts real frames, because a browser may delay them when the window is in the background
const nextFrames = async (n = 3) => {
  for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame)
  await wait(0)
}

function check(condition, message) {
  if (!condition) throw new Error(message)
}
function equal(actual, expected, message = 'value') {
  const [a, b] = [JSON.stringify(actual), JSON.stringify(expected)]
  if (a !== b) throw new Error(`${message}: expected ${b}, got ${a}`)
}

async function mount(children, canvasProps = {}) {
  const host = stage.appendChild(document.createElement('div'))
  const app = createRoot(host)
  let state
  const render = (next, props = canvasProps) =>
    flushSync(() => app.render(html`<${StrictMode}><${Canvas} ...${props} onCreated=${(s) => { state = s }}>${next}<//><//>`))
  render(children)
  await nextFrames()
  return {
    host, render,
    get state() { return state },
    get scene() { return state.scene },
    get canvas() { return host.querySelector('canvas') },
    unmount() { flushSync(() => app.unmount()); host.remove() },
    fire(type, x = 100, y = 100) {
      const canvas = host.querySelector('canvas')
      const rect = canvas.getBoundingClientRect()
      const Type = type.startsWith('pointer') ? PointerEvent : MouseEvent
      canvas.dispatchEvent(new Type(type, { clientX: rect.left + x, clientY: rect.top + y, pointerId: 1, bubbles: true }))
    },
    click(x, y) { this.fire('pointerdown', x, y); this.fire('pointerup', x, y); this.fire('click', x, y) },
  }
}

const box = (props, size = 2) => html`<${T.Mesh} ...${props}><${T.BoxGeometry} args=${[size, size, size]} /><${T.MeshBasicMaterial} /><//>`

test('builds the scene graph', async (t) => {
  const c = t(await mount(html`<${T.Group} name="g">${box({ name: 'm', position: [1, 2, 3], scale: 2 })}<//>`))
  equal(c.scene.children.length, 1, 'scene children (StrictMode must not duplicate)')
  const mesh = c.scene.getObjectByName('m')
  equal(mesh.parent.name, 'g', 'parent')
  equal(mesh.position.toArray(), [1, 2, 3], 'position')
  equal(mesh.scale.toArray(), [2, 2, 2], 'scale')
  equal(mesh.geometry.type, 'BoxGeometry', 'geometry')
  check(mesh.material.isMeshBasicMaterial, 'material attached')
})

test('updates in place and restores removed props', async (t) => {
  const c = t(await mount(box({ position: [1, 0, 0], visible: false, 'material-color': 'red' })))
  const mesh = c.scene.children[0]
  equal(mesh.material.color.getHexString(), 'ff0000', 'pierced colour')
  c.render(box({}))
  check(c.scene.children[0] === mesh, 'same object kept')
  equal(mesh.position.toArray(), [0, 0, 0], 'position restored')
  equal(mesh.visible, true, 'visible restored')
  equal(mesh.material.color.getHexString(), 'ffffff', 'colour restored')
})

test('changed args rebuild the object, keep children, update refs and dispose the old one', async (t) => {
  const ref = createRef()
  const light = (w) => html`<${T.InstancedMesh} ref=${ref} args=${[undefined, undefined, w]}><${T.BoxGeometry} /><${T.Group} name="child" /><//>`
  const c = t(await mount(light(1)))
  const old = ref.current
  let disposed = 0
  old.addEventListener('dispose', () => disposed++)
  c.render(light(2))
  check(ref.current !== old && ref.current.count === 2, 'ref points at the new object')
  equal(c.scene.children.length, 1, 'old object removed')
  equal(ref.current.children.map((o) => o.name), ['child'], 'child moved over')
  equal(ref.current.geometry.type, 'BoxGeometry', 'geometry moved over')
  equal(disposed, 1, 'old object disposed')
})

test('unmounting disposes owned objects but never primitives', async (t) => {
  const own = createRef()
  const model = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())
  const c = t(await mount(html`<${T.Mesh}><${T.BoxGeometry} ref=${own} /><//><${Primitive} object=${model} />`))
  let owned = 0
  let foreign = 0
  own.current.addEventListener('dispose', () => owned++)
  model.geometry.addEventListener('dispose', () => foreign++)
  c.render(null)
  equal(c.scene.children.length, 0, 'scene is empty')
  equal([owned, foreign], [1, 0], 'dispose calls [owned, primitive]')
})

test('attach: arrays, functions, nested paths and swapping', async (t) => {
  const mat = (On) => html`<${T.Mesh}>${On ? html`<${T.MeshStandardMaterial} key="a" />` : html`<${T.MeshBasicMaterial} key="b" />`}<//>`
  const c = t(await mount(mat(true)))
  c.render(mat(false))
  check(c.scene.children[0].material.isMeshBasicMaterial, 'new material wins the swap')
  c.render(html`<${T.Mesh} key="n"><${T.MeshBasicMaterial} attach="material-0" /><${T.MeshNormalMaterial} attach="material-1" /><//>`)
  equal(c.scene.children[0].material.map((m) => m.type), ['MeshBasicMaterial', 'MeshNormalMaterial'], 'material array')
})

test('custom classes work through element()', async (t) => {
  class Custom extends THREE.Object3D { speed = 1 }
  const C = element(Custom)
  const c = t(await mount(html`<${C} speed=${5} />`))
  equal(c.scene.children[0].speed, 5)
})

test('the loop sleeps when idle, wakes on change, and runs for useFrame', async (t) => {
  let calls = 0
  let last
  const Ticker = () => { useFrame((_, delta) => { calls++; last = delta }); return null }
  const c = t(await mount(box({})))
  await nextFrames(6)
  const frames = () => c.state.gl.info.render.frame
  const idle = frames()
  await nextFrames(10)
  equal(frames(), idle, 'frames while idle')
  c.render(box({ position: [0.1, 0, 0] }))
  await nextFrames()
  equal(frames(), idle + 1, 'one frame per change')
  c.render(html`${box({ key: 'box' })}<${Ticker} key="ticker" />`)
  await nextFrames(10)
  check(calls > 3, `useFrame ran ${calls} times`)
  check(last > 0 && last <= 0.1, `delta was ${last}`)
  c.render(box({}))
  await nextFrames()
  const stopped = calls
  await nextFrames(6)
  equal(calls, stopped, 'calls after unmount')
})

test('a throwing useFrame does not stop the others', async (t) => {
  let good = 0
  const Bad = () => { useFrame(() => { throw new Error('intentional') }); return null }
  const Good = () => { useFrame(() => { good++ }, { order: 1 }); return null }
  const original = console.error
  let logged = 0
  console.error = () => logged++
  try {
    t(await mount(html`<${Bad} /><${Good} />`))
    await nextFrames(10)
  } finally {
    console.error = original
  }
  check(good > 2, 'other callbacks keep running')
  equal(logged, 1, 'errors logged once')
})

test('click hits the nearest object, bubbles, and respects stopPropagation', async (t) => {
  const log = []
  const tree = (stop) => html`
    <${T.Group} onClick=${() => log.push('group')}>
      ${box({ key: 'f', position: [0, 0, 1], onClick: (e) => { log.push('front'); if (stop) { const { stopPropagation } = e; stopPropagation() } } })}
      ${box({ key: 'b', position: [0, 0, -2], onClick: () => log.push('back') })}
    <//>`
  const c = t(await mount(tree(false)))
  c.click()
  equal(log.splice(0), ['front', 'group'], 'bubbling')
  c.render(tree(true))
  c.click()
  equal(log.splice(0), ['front'], 'stopped')
})

test('drags are not clicks, invisible objects are skipped, misses are reported', async (t) => {
  const log = []
  const props = { onPointerMissed: () => log.push('missed') }
  const c = t(await mount(box({ onClick: () => log.push('hit') }), props))
  c.fire('pointerdown', 90, 100); c.fire('pointerup', 110, 100); c.fire('click', 110, 100)
  equal(log.splice(0), [], 'drag')
  c.click(2, 2)
  equal(log.splice(0), ['missed'], 'miss')
  c.render(box({ visible: false, onClick: () => log.push('hit') }), props)
  c.click()
  equal(log.splice(0), ['missed'], 'invisible')
})

test('hover enters and leaves once, with many moves handled in one frame', async (t) => {
  const log = []
  let moves = 0
  const c = t(await mount(box({ onPointerEnter: () => log.push('in'), onPointerLeave: () => log.push('out'), onPointerMove: () => moves++ })))
  for (let i = 0; i < 50; i++) c.fire('pointermove', 100 + i / 10, 100)
  await nextFrames()
  equal(moves, 1, 'moves handled')
  c.fire('pointermove', 1, 1)
  await nextFrames()
  equal(log, ['in', 'out'])
})

test('capturePointer keeps a drag on its object', async (t) => {
  let moves = 0
  const c = t(await mount(box({ onPointerDown: (e) => e.capturePointer(), onPointerMove: () => moves++ })))
  c.fire('pointerdown')
  c.fire('pointermove', 1, 1)
  await nextFrames()
  equal(moves, 1, 'moves outside while captured')
  c.fire('pointerup', 1, 1)
  c.fire('pointermove', 2, 2)
  await nextFrames()
  equal(moves, 1, 'moves after release')
})

test('useLoader suspends, caches, and reports failures to an error boundary', async (t) => {
  let loads = 0
  class Loader { async loadAsync(url) { loads++; await wait(30); if (url === 'bad') throw new Error('404'); return { url } } }
  const Item = ({ url }) => { const data = useLoader(Loader, url); return html`<${T.Group} name=${data.url} />` }
  class Boundary extends Component {
    state = { error: null }
    static getDerivedStateFromError(error) { return { error } }
    render() { return this.state.error ? html`<${T.Group} name="failed" />` : this.props.children }
  }
  const original = console.error
  console.error = () => {}
  try {
    const c = t(await mount(html`
      <${Suspense} fallback=${html`<${T.Group} name="loading" />`}><${Item} url="a" /><${Item} url="a" /><//>
      <${Boundary}><${Suspense} fallback=${null}><${Item} url="bad" /><//><//>`))
    await wait(1000) // React shows a fallback for at least 300 ms
    equal(c.scene.children.map((o) => o.name).sort(), ['a', 'a', 'failed'])
    equal(loads, 2, 'one load per url')
  } finally {
    console.error = original
  }
})

test('a replaced camera is fitted to the canvas', async (t) => {
  const camera = new THREE.PerspectiveCamera(50, 9)
  const Swap = () => { const set = useThree((s) => s.set); const [done, go] = useState(false); if (!done) queueMicrotask(() => { set({ camera }); go(true) }); return null }
  const c = t(await mount(html`<${Swap} />`))
  equal(camera.aspect, 1, 'aspect')
  c.host.style.width = '300px'
  await nextFrames(4)
  equal(camera.aspect, 1.5, 'aspect after resize')
  equal(c.canvas.clientWidth, 300, 'canvas width')
})

test('Activity can hide and show a canvas without losing the scene', async (t) => {
  const host = stage.appendChild(document.createElement('div'))
  const app = createRoot(host)
  let state
  const show = (mode) => flushSync(() => app.render(html`<${Activity} mode=${mode}><${Canvas} onCreated=${(s) => { state = s }}>${box({ name: 'kept' })}<//><//>`))
  t({ unmount() { flushSync(() => app.unmount()); host.remove() } })
  show('visible'); await nextFrames()
  const mesh = state.scene.getObjectByName('kept')
  show('hidden'); await wait(100)
  show('visible'); await nextFrames(4)
  check(state.scene.getObjectByName('kept') === mesh, 'same mesh after showing again')
  equal(host.querySelectorAll('canvas').length, 1, 'canvases')
  check(state.gl.info.render.frame > 0, 'draws again')
})

test('mounting 30 canvases in turn does not exhaust WebGL contexts', async () => {
  const original = console.warn
  const warnings = []
  console.warn = (...args) => warnings.push(args.join(' '))
  try {
    for (let i = 0; i < 30; i++) {
      const c = await mount(box({}))
      check(!c.state.gl.getContext().isContextLost(), `context ${i} is alive`)
      c.unmount()
    }
  } finally {
    console.warn = original
  }
  equal(warnings.filter((w) => /context/i.test(w)), [], 'context warnings')
})

test('shows the fallback when no renderer can start', async (t) => {
  const c = t(await mount(box({}), { renderer: () => { throw new Error('no GPU') }, fallback: 'No 3D here' }))
  check(c.host.textContent.includes('No 3D here'), 'fallback text')
})

test('Controls move the camera only when used', async (t) => {
  const c = t(await mount(html`${box({})}<${Controls} />`))
  await nextFrames(20)
  const frame = c.state.gl.info.render.frame
  await nextFrames(10)
  equal(c.state.gl.info.render.frame, frame, 'idle frames')
  const before = c.state.camera.position.z
  c.canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 200, bubbles: true, cancelable: true }))
  await nextFrames(4)
  check(c.state.camera.position.z !== before, 'wheel zooms')
})

test('renders real pixels with WebGL', async (t) => {
  const c = t(await mount(box({ 'material-color': '#00ff00', 'material-toneMapped': false })))
  equal(centre(c), [0, 255, 0, 255])
})

function centre(c) {
  c.state.gl.render(c.state.scene, c.state.camera)
  const copy = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')
  copy.drawImage(c.canvas, c.canvas.width / 2, c.canvas.height / 2, 1, 1, 0, 0, 1, 1)
  return [...copy.getImageData(0, 0, 1, 1).data]
}

const results = document.getElementById('results')
let failed = 0
for (const { name, run } of tests) {
  const cleanup = []
  const item = results.appendChild(document.createElement('li'))
  try {
    await run((c) => (cleanup.push(c), c))
    for (const c of cleanup.splice(0)) c.unmount()
    item.textContent = `pass: ${name}`
  } catch (error) {
    failed++
    item.className = 'fail'
    item.textContent = `FAIL: ${name}\n${error.stack}`
    for (const c of cleanup) try { c.unmount() } catch {}
  }
}
document.getElementById('summary').textContent = `${tests.length - failed} of ${tests.length} passed`
window.testsDone = true
