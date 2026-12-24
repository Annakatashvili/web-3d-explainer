// Everything the models share: light, shadow, movement, buttons and the status line.
// A model (see models/) only says what its parts look like and where they belong.
import { createElement as h, useEffect, useLayoutEffect, useRef, useState } from './vendor/react.js'
import { createRoot } from './vendor/react-dom-client.js'
import * as THREE from './vendor/three.module.min.js'
import { RoomEnvironment } from './vendor/RoomEnvironment.js'
import { Canvas, Controls, T, useFrame, useThree } from './lib/index.js'

const lessMotion = matchMedia('(prefers-reduced-motion: reduce)')
const smooth = (t) => t * t * (3 - 2 * t)
/** Falls like a real object, with one small bounce. */
const drop = (t) => (t < 0.7 ? (t / 0.7) ** 2 : 1 - 0.24 * ((t - 0.7) / 0.3) * (1 - (t - 0.7) / 0.3))

/** Moves the parts to their places, then unmounts so the page stops drawing. */
function Move({ model, meshes, out, begin, done }) {
  // Tells the parent that nothing is in place any more. Without this, undoing a click
  // before the movement ends would leave the parts frozen half-way.
  useLayoutEffect(begin, [])
  const plan = useRef(null)
  const time = useRef(0)
  useFrame((_, delta) => {
    plan.current ??= meshes.current.map((mesh, i) => {
      const goal = model.pose(i, out)
      const from = { position: mesh.position.clone(), rotation: mesh.quaternion.clone(), opacity: mesh.material.opacity }
      const leaves = goal.opacity === 0
      const falls = goal.falls && from.opacity === 1 && from.position.y - goal.position.y > 0.3
      // The missing part leaves first and comes back last
      const start = leaves ? 0 : from.opacity < 1 ? 0.6 : out < 0 ? 0 : 0.25
      return { from, goal, start, length: leaves ? 0.45 : falls ? 1 : 0.7, ease: falls ? drop : smooth }
    })
    time.current += lessMotion.matches ? 10 : Math.min(delta, 0.05)
    let moving = false
    meshes.current.forEach((mesh, i) => {
      const { from, goal, start, length, ease } = plan.current[i]
      const t = Math.min(1, Math.max(0, (time.current - start) / length))
      if (t < 1) moving = true
      const { material } = mesh
      mesh.position.lerpVectors(from.position, goal.position, ease(t))
      mesh.quaternion.slerpQuaternions(from.rotation, goal.rotation, ease(t))
      if (goal.opacity > 0) model.adjust?.(mesh)
      material.opacity = from.opacity + (goal.opacity - from.opacity) * t

      const faded = material.opacity < 1
      if (material.transparent !== faded) {
        material.transparent = faded
        material.needsUpdate = true
      }
      mesh.visible = material.opacity > 0
      mesh.castShadow = material.opacity > 0.5
    })
    if (!moving) done()
  })
  return null
}

function Part({ index, geometry, color, glow, present, toggle, register }) {
  const mesh = useRef(null)
  const [hover, setHover] = useState(false)
  useLayoutEffect(() => {
    register(index, mesh.current)
  })
  const point = (on) => () => {
    setHover(on)
    document.body.style.cursor = on ? 'pointer' : ''
  }
  return h(
    T.Mesh,
    {
      ref: mesh,
      geometry,
      castShadow: true,
      receiveShadow: true,
      onClick: present ? () => toggle(index) : undefined,
      onPointerEnter: present ? point(true) : undefined,
      onPointerLeave: present ? point(false) : undefined,
    },
    h(T.MeshPhysicalMaterial, {
      color,
      roughness: 0.28,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      emissive: glow,
      emissiveIntensity: hover && present ? 0.3 : 0,
    }),
  )
}

function Parts({ model, colors, out, toggle, meshes, onState }) {
  const [settled, setSettled] = useState(-1) // null while the parts are moving
  useLayoutEffect(() => {
    meshes.current.forEach((mesh, i) => {
      const { position, rotation } = model.pose(i, -1)
      mesh.position.copy(position)
      mesh.quaternion.copy(rotation)
    })
  }, [])
  useEffect(() => onState(settled === out ? 'still' : 'moving'), [settled, out])
  return h(
    T.Group,
    { rotation: [0, model.turn ?? 0, 0] },
    model.geometries.map((geometry, index) =>
      h(Part, {
        key: index, index, geometry, color: colors[index], glow: colors[0], present: out !== index, toggle,
        register: (i, mesh) => { meshes.current[i] = mesh },
      }),
    ),
    settled !== out &&
      h(Move, { key: out, model, meshes, out, begin: () => setSettled(null), done: () => setSettled(out) }),
  )
}

/** Soft studio reflections, made in code so that no image has to be downloaded. */
function Studio() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    if (!gl) return
    const generator = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const target = generator.fromScene(room, 0.04)
    scene.environment = target.texture
    scene.environmentIntensity = 0.75
    invalidate()
    return () => {
      scene.environment = null
      target.dispose()
      room.dispose()
      generator.dispose()
    }
  }, [gl, scene, invalidate])
  return null
}

/** "a, b and c" in the page's language. Browsers do not know every language, so `and` can be given in the HTML. */
function list(names, and) {
  if (and && names.length > 1) return `${names.slice(0, -1).join(', ')} ${and} ${names.at(-1)}`
  const language = document.documentElement.lang || 'en'
  return Intl.ListFormat.supportedLocalesOf(language).length ? new Intl.ListFormat(language).format(names) : names.join(', ')
}

function App({ section, model, parts, meshes }) {
  const [out, setOut] = useState(-1)
  const [ready, setReady] = useState(false) // the buttons appear only once the 3D view works
  const toggle = (index) => setOut((current) => (current === index ? -1 : index))
  const { idle = '', missing = '', takeOut = 'Take it out', putBack = 'Put it back', label = '' } = section.dataset

  useEffect(() => {
    if (!ready) return
    const abort = new AbortController()
    parts.forEach(({ button }, i) => {
      button.hidden = false
      button.addEventListener('click', () => toggle(i), { signal: abort.signal })
    })
    return () => {
      abort.abort()
      parts.forEach(({ button }) => { button.hidden = true })
    }
  }, [ready])

  useEffect(() => {
    if (!ready) return
    document.body.style.cursor = ''
    parts.forEach(({ button }, i) => {
      button.setAttribute('aria-pressed', String(i === out))
      button.firstChild.textContent = i === out ? putBack : takeOut
    })
    const others = parts.filter((_, i) => i !== out).map((part) => part.name)
    section.querySelector('[data-status]').textContent =
      out < 0
        ? idle
        : (parts[out].missing ?? missing)
            .replaceAll('{out}', parts[out].name)
            .replaceAll('{others}', list(others, section.dataset.and))
  }, [ready, out])

  return h(
    Canvas,
    {
      shadows: true,
      camera: model.camera,
      onCreated: ({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping // keeps brand colours close to their real values
        const still = section.querySelector('[data-still]')
        if (still) still.style.display = 'none'
        setReady(true)
      },
      fallback: null,
      role: 'img',
      'aria-label': label,
    },
    h(Studio),
    h(T.DirectionalLight, {
      position: [3, 7, 4], intensity: 2.2, castShadow: true,
      'shadow-mapSize': [2048, 2048], 'shadow-radius': 6, 'shadow-normalBias': 0.03,
      'shadow-camera-left': -4, 'shadow-camera-right': 4, 'shadow-camera-top': 4, 'shadow-camera-bottom': -4,
    }),
    h(Parts, { model, colors: parts.map((part) => part.color), out, toggle, meshes, onState: (state) => { section.dataset.state = state } }),
    h(T.Mesh, { rotation: [-Math.PI / 2, 0, 0], position: [0, model.floor, 0], receiveShadow: true },
      h(T.PlaneGeometry, { args: [30, 30] }),
      h(T.ShadowMaterial, { color: '#0b1a5c', opacity: 0.16 })),
    // No zoom: the wheel and vertical swipes must keep scrolling the page
    h(Controls, { target: model.camera.lookAt, enableZoom: false, enablePan: false, minPolarAngle: 0.7, maxPolarAngle: 1.55 }),
  )
}

/** Starts one section. Returns { meshes, stop } for tests and for pages that swap content without reloading. */
export async function start(section) {
  const name = section.dataset.explainer
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`web-3d-explainer: unknown model "${name}"`)
  const parts = [...section.querySelectorAll('[data-part]')].map((part) => ({
    name: part.dataset.part,
    missing: part.dataset.missing,
    color: getComputedStyle(part).getPropertyValue('--part').trim() || '#2f54eb',
    button: part.querySelector('button'),
  }))
  const { default: build } = await import(`./models/${name}.js`)
  const model = build(parts.length)
  const meshes = { current: [] }
  const root = createRoot(section.querySelector('[data-mount]'))
  root.render(h(App, { section, model, parts, meshes }))
  return {
    meshes,
    stop() {
      root.unmount()
      model.geometries.forEach((geometry) => geometry.dispose())
      const still = section.querySelector('[data-still]')
      if (still) still.style.display = ''
    },
  }
}
