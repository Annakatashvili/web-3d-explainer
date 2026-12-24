// One Root per <Canvas>: its state, its frame loop and its renderer.
import * as THREE from '../vendor/three.module.min.js'
import { Events } from './events.js'

const MAX_DELTA = 0.1 // seconds. Stops animations jumping after a background tab wakes up

export class Root {
  config = { frameloop: 'auto', dpr: [1, 2] }
  listeners = new Set()
  frames = [] // useFrame subscriptions, sorted by order
  events = new Events(this)
  dirty = false
  handle = 0
  lastTime = null
  elapsed = 0
  rendered = 0

  constructor(camera) {
    this.state = {
      gl: null,
      scene: new THREE.Scene(),
      camera: createCamera(camera),
      size: { width: 0, height: 0 },
      invalidate: () => this.invalidate(),
      advance: (time) => this.advance(time),
      set: (partial) => this.set(partial),
    }
  }

  get = () => this.state

  subscribe = (listener) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  set(partial) {
    const before = this.state
    this.state = { ...before, ...partial }
    if (this.state.camera !== before.camera || this.state.size !== before.size) fitCamera(this.state.camera, this.state.size)
    for (const listener of [...this.listeners]) listener()
    this.invalidate()
  }

  // ---- frame loop ----

  /** 'auto' animates only while something uses useFrame, and otherwise sleeps until something changes. */
  get continuous() {
    const { frameloop } = this.config
    return frameloop === 'always' || (frameloop === 'auto' && this.frames.some((f) => !f.passive))
  }

  invalidate() {
    this.dirty = true
    if (this.config.frameloop !== 'never') this.requestTick()
  }

  requestTick() {
    if (!this.handle && this.state.gl) this.handle = requestAnimationFrame(this.tick)
  }

  tick = (time) => {
    this.handle = 0
    this.events.flushMoves()
    if (this.config.frameloop === 'never') return
    if (this.dirty || this.continuous) this.advance(time)
    if (this.continuous) this.requestTick()
    else if (!this.handle) this.lastTime = null // going to sleep
  }

  advance(time = performance.now()) {
    // Cleared first, so an invalidate() from a callback requests another frame
    this.dirty = false
    const delta = this.lastTime === null ? 1 / 60 : Math.min(Math.max((time - this.lastTime) / 1000, 0), MAX_DELTA)
    this.lastTime = time
    this.elapsed += delta

    for (const frame of [...this.frames]) {
      try {
        frame.callback.current(this.state, delta, this.elapsed)
      } catch (error) {
        // One broken callback must not freeze the scene, or log 60 errors a second
        this.removeFrame(frame)
        console.error('react-three-lite: a useFrame callback threw and was stopped.', error)
      }
    }
    this.draw()
  }

  draw() {
    const { gl, scene, camera, size } = this.state
    if (!gl || !size.width || !size.height) return
    if (this.config.render) this.config.render(this.state)
    else gl.render(scene, camera)
    this.rendered++
  }

  addFrame(frame) {
    this.frames = [...this.frames, frame].sort((a, b) => a.order - b.order)
    this.invalidate()
    return () => this.removeFrame(frame)
  }

  removeFrame(frame) {
    this.frames = this.frames.filter((f) => f !== frame)
  }

  // ---- renderer ----

  /** Starts using a renderer. Returns the function that releases everything again. */
  connect(gl, canvas, host) {
    const disconnectEvents = this.events.connect(canvas)

    const resize = () => {
      const width = host.clientWidth
      const height = host.clientHeight
      const { dpr } = this.config
      gl.setPixelRatio(Array.isArray(dpr) ? Math.min(Math.max(window.devicePixelRatio, dpr[0]), dpr[1]) : dpr)
      gl.setSize(width, height)
      this.set({ size: { width, height } })
      // Resizing clears the canvas. Drawing now, not next frame, avoids a flash
      if (this.config.frameloop !== 'never') this.draw()
    }

    // Moving the window to a screen with another pixel density does not resize the canvas
    let query
    const watchDensity = () => {
      query?.removeEventListener('change', onDensity)
      query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
      query.addEventListener('change', onDensity)
    }
    const onDensity = () => {
      resize()
      watchDensity()
    }

    this.resize = resize
    this.set({ gl })
    resize()
    watchDensity()
    const observer = new ResizeObserver(() => {
      const { size } = this.state
      if (host.clientWidth !== size.width || host.clientHeight !== size.height) resize()
    })
    observer.observe(host)

    return () => {
      observer.disconnect()
      query.removeEventListener('change', onDensity)
      disconnectEvents()
      cancelAnimationFrame(this.handle)
      this.handle = 0
      this.lastTime = null
      this.resize = undefined
      this.set({ gl: null })
      releaseRenderer(gl)
    }
  }
}

export async function releaseRenderer(gl) {
  try {
    await gl.dispose()
    // Browsers allow about 16 WebGL contexts, and dispose() alone does not give one back
    gl.forceContextLoss?.()
  } catch (error) {
    console.warn('react-three-lite: the renderer did not shut down cleanly.', error)
  }
}

function createCamera(options = {}) {
  if (options.isCamera) return options
  const { position = [0, 0, 5], lookAt = [0, 0, 0], ...rest } = options
  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000)
  Object.assign(camera, rest)
  camera.position.set(...position)
  camera.lookAt(...lookAt)
  return camera
}

function fitCamera(camera, { width, height }) {
  if (!width || !height) return
  if (camera.isPerspectiveCamera) {
    camera.aspect = width / height
  } else if (camera.isOrthographicCamera) {
    // One unit is one pixel at zoom 1
    camera.left = width / -2
    camera.right = width / 2
    camera.top = height / 2
    camera.bottom = height / -2
  }
  camera.updateProjectionMatrix?.()
}
