// Pointer events for 3D objects.
//
// Rules, chosen to match the DOM:
//   - the nearest visible object with a handler (its own or an ancestor's) receives the event
//   - the event then bubbles up through its ancestors until stopPropagation()
//   - pointer moves are raycast at most once per frame, however many the browser sends
import * as THREE from '../vendor/three.module.min.js'

export const HANDLERS = new Set([
  'onClick', 'onDoubleClick', 'onContextMenu', 'onWheel',
  'onPointerDown', 'onPointerUp', 'onPointerMove', 'onPointerEnter', 'onPointerLeave',
])

const DIRECT = {
  click: 'onClick', dblclick: 'onDoubleClick', contextmenu: 'onContextMenu', wheel: 'onWheel',
  pointerdown: 'onPointerDown', pointerup: 'onPointerUp',
}

const CLICK_TOLERANCE = 5 // px the pointer may travel before a click counts as a drag

export class Events {
  /** object -> { current: handlers } */
  handlers = new Map()
  moves = new Map() // pointerId -> latest unprocessed move
  hovered = new Map() // pointerId -> Set of objects
  captured = new Map() // pointerId -> object
  down = null
  raycasts = 0
  raycaster = new THREE.Raycaster()
  pointer = new THREE.Vector2()

  constructor(root) {
    this.root = root
  }

  connect(canvas) {
    this.canvas = canvas
    const abort = new AbortController()
    const on = (type, fn) => canvas.addEventListener(type, fn, { signal: abort.signal, passive: type === 'wheel' ? false : undefined })

    for (const type in DIRECT) on(type, (event) => this.direct(type, event))
    on('pointermove', (event) => {
      if (!this.handlers.size) return
      this.moves.set(event.pointerId, event)
      this.root.requestTick()
    })
    for (const type of ['pointerleave', 'pointercancel']) {
      on(type, (event) => {
        this.moves.delete(event.pointerId)
        this.captured.delete(event.pointerId)
        this.hover(event, null)
        this.hovered.delete(event.pointerId)
      })
    }
    return () => {
      abort.abort()
      this.moves.clear()
      this.hovered.clear()
      this.captured.clear()
      this.down = null
    }
  }

  forget(object) {
    this.handlers.delete(object)
    for (const set of this.hovered.values()) set.delete(object)
    for (const [id, target] of this.captured) if (target === object) this.captured.delete(id)
  }

  /** Runs once per frame. */
  flushMoves() {
    if (!this.moves.size) return
    const moves = [...this.moves.values()]
    this.moves.clear()
    for (const event of moves) {
      const hit = this.raycast(event)
      if (!this.captured.has(event.pointerId)) this.hover(event, hit)
      this.dispatch('onPointerMove', event, hit)
    }
  }

  direct(type, event) {
    if (type === 'pointerdown') this.down = { x: event.clientX, y: event.clientY, path: [] }
    const { onPointerMissed } = this.root.config
    if (!this.handlers.size && !onPointerMissed) return

    const hit = this.raycast(event)
    const path = this.path(hit)
    if (type === 'pointerdown') this.down.path = path

    if (type === 'click') {
      const down = this.down
      if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > CLICK_TOLERANCE) return
      if (!path.length) return void onPointerMissed?.(event)
      // Press and release must land on the same object, as in the DOM
      this.dispatch('onClick', event, hit, down ? path.filter((o) => down.path.includes(o)) : path)
      return
    }

    this.dispatch(DIRECT[type], event, hit)
    if (type === 'pointerup') this.captured.delete(event.pointerId)
  }

  raycast(event) {
    const { camera } = this.root.state
    const rect = this.canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
    camera.updateMatrixWorld()
    this.raycaster.setFromCamera(this.pointer, camera)
    this.raycasts++

    // An object under another interactive object is already covered by its ancestor's recursive raycast
    const targets = []
    for (const object of this.handlers.keys()) {
      let covered = false
      for (let p = object.parent; p && !covered; p = p.parent) covered = this.handlers.has(p)
      if (!covered) targets.push(object)
    }
    return this.raycaster.intersectObjects(targets, true).find((hit) => isVisible(hit.object)) ?? null
  }

  /** The interactive objects a hit bubbles through, innermost first. */
  path(hit) {
    const path = []
    for (let o = hit?.object; o; o = o.parent) if (this.handlers.has(o)) path.push(o)
    return path
  }

  hover(event, hit) {
    const before = this.hovered.get(event.pointerId) ?? new Set()
    const path = this.path(hit)
    const now = new Set(path)
    this.hovered.set(event.pointerId, now)
    for (const object of before) if (!now.has(object)) this.call(object, 'onPointerLeave', this.event(event, hit))
    for (const object of path) if (!before.has(object)) this.call(object, 'onPointerEnter', this.event(event, hit))
  }

  dispatch(name, native, hit, path) {
    const target = this.captured.get(native.pointerId)
    if (target) path = [target]
    const event = this.event(native, hit)
    for (const object of path ?? this.path(hit)) {
      this.call(object, name, event)
      if (event.stopped) break
    }
  }

  call(object, name, event) {
    const handler = this.handlers.get(object)?.current[name]
    if (!handler) return
    event.eventObject = object
    handler(event)
  }

  event(native, hit) {
    const { captured, canvas, raycaster } = this
    const event = {
      ...hit, // distance, point, object, face, uv, instanceId...
      ray: raycaster.ray.clone(),
      nativeEvent: native,
      stopped: false,
      stopPropagation() {
        event.stopped = true
      },
      /** Keep sending this pointer's events to this object until it is released. Used for dragging. */
      capturePointer() {
        captured.set(native.pointerId, event.eventObject)
        try {
          canvas.setPointerCapture(native.pointerId)
        } catch {
          // The pointer is already gone
        }
      },
    }
    return event
  }
}

function isVisible(object) {
  for (let o = object; o; o = o.parent) if (!o.visible) return false
  return true
}
