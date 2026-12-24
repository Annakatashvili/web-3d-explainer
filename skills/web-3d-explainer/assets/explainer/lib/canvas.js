import * as THREE from '../vendor/three.module.min.js'
import { createElement as h, Suspense, useLayoutEffect, useRef, useState } from '../vendor/react.js'
import { ParentContext, RootContext } from './context.js'
import { releaseRenderer, Root } from './root.js'

function webgl(options) {
  const gl = new THREE.WebGLRenderer(options)
  gl.toneMapping = THREE.ACESFilmicToneMapping
  return gl
}

/** The 3D viewport. Fills its parent element, so give the parent a height. */
export function Canvas({
  children,
  camera, // { position, lookAt, fov, near, far } or a three.js camera. Read once, on creation
  renderer = webgl, // read once. ({ canvas, antialias, alpha, powerPreference }) => renderer, or a promise for one
  frameloop = 'auto', // 'auto' | 'always' | 'never'
  dpr = [1, 2], // a number, or [min, max] around the screen's own density
  shadows = false, // read once
  render, // (state) => void, replaces gl.render for post-processing
  fallback, // shown if no renderer can start
  onCreated,
  onPointerMissed,
  style,
  ...rest // className, aria-label...
}) {
  const host = useRef(null)
  const [root] = useState(() => new Root(camera))
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(null)

  useLayoutEffect(() => {
    const densityChanged = String(root.config.dpr) !== String(dpr)
    root.config = { frameloop, dpr, render, onPointerMissed }
    if (densityChanged) root.resize?.()
    root.invalidate()
  }, [root, frameloop, String(dpr), render, onPointerMissed])

  useLayoutEffect(() => {
    // Every renderer gets a fresh <canvas>: a released WebGL context can never be used again,
    // and React may run this effect more than once (StrictMode, Activity)
    const canvas = document.createElement('canvas')
    canvas.style.display = 'block'
    host.current.append(canvas)
    let cancelled = false
    let disconnect

    const start = (gl) => {
      if (cancelled) return void releaseRenderer(gl)
      if (gl.shadowMap) gl.shadowMap.enabled = shadows
      disconnect = root.connect(gl, canvas, host.current)
      setReady(true)
      onCreated?.(root.state)
    }
    const fail = (reason) => {
      if (!cancelled) setError(reason ?? new Error('react-three-lite: the renderer could not start.'))
    }

    try {
      const gl = renderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
      if (typeof gl.then === 'function') gl.then(start).catch(fail)
      else start(gl)
    } catch (reason) {
      fail(reason)
    }

    return () => {
      cancelled = true
      disconnect?.()
      canvas.remove()
    }
    // renderer, shadows and onCreated are read once, so inline functions do not restart the renderer
  }, [root])

  if (error && fallback === undefined) throw error

  return h(
    'div',
    { ...rest, style: { position: 'relative', width: '100%', height: '100%', overflow: 'hidden', ...style } },
    h('div', { ref: host, style: { position: 'absolute', inset: 0 } }),
    error
      ? fallback
      : ready &&
          h(RootContext, { value: root }, h(ParentContext, { value: root.state.scene }, h(Suspense, { fallback: null }, children))),
  )
}
