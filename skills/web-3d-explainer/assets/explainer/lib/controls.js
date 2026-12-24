import { useEffect, useRef } from '../vendor/react.js'
import { OrbitControls } from '../vendor/OrbitControls.js'
import { useFrame, useThree } from './hooks.js'

/** Drag to rotate, scroll to zoom. Extra props are set on three.js's OrbitControls. */
export function Controls({ target = [0, 0, 0], ...options }) {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  const controls = useRef(null)
  const [x, y, z] = target

  useEffect(() => {
    if (!gl) return
    const current = (controls.current = new OrbitControls(camera, gl.domElement))
    current.enableDamping = true
    current.addEventListener('change', invalidate)
    return () => {
      controls.current = null
      current.dispose()
    }
  }, [gl, camera, invalidate])

  useEffect(() => {
    if (!controls.current) return
    Object.assign(controls.current, options)
    controls.current.target.set(x, y, z)
    invalidate()
  })

  // Passive: damping asks for more frames through 'change', then lets the loop sleep
  useFrame((_, delta) => controls.current?.update(delta), { order: -100, passive: true })
  return null
}
