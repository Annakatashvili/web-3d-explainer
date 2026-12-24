// Turns three.js classes into React components, using only public React APIs.
import * as THREE from '../vendor/three.module.min.js'
import { createElement, useContext, useImperativeHandle, useLayoutEffect, useRef, useState } from '../vendor/react.js'
import { ParentContext, useRoot } from './context.js'
import { HANDLERS } from './events.js'
import { applyProp, attachTo, same } from './props.js'

const NO_ARGS = []

/** Makes a component from any three.js class: const Knot = element(TorusKnotGeometry) */
export function element(Class) {
  function ThreeElement({ args = NO_ARGS, dispose = true, ...props }) {
    // New constructor arguments mean a new object, since three.js cannot change them afterwards
    const [held, setHeld] = useState(() => ({ args, object: new Class(...args) }))
    let { object } = held
    if (!same(held.args, args)) {
      object = new Class(...args)
      setHeld({ args, object })
    }
    return useNode(object, dispose, props)
  }
  ThreeElement.displayName = Class.name
  return ThreeElement
}

/** Shows an object you already have, such as a loaded model. It is never disposed for you. */
export function Primitive({ object, ...props }) {
  return useNode(object, false, props)
}

/** Every three.js class as a component: <T.Mesh>, <T.BoxGeometry>, <T.PointLight>... */
export const T = /* @__PURE__ */ new Proxy({}, {
  get(cache, name) {
    if (typeof name !== 'string') return undefined
    if (!cache[name]) {
      if (typeof THREE[name] !== 'function') throw new Error(`react-three-lite: three.js has no class called "${name}".`)
      cache[name] = element(THREE[name])
    }
    return cache[name]
  },
})

function useNode(object, owned, { attach, children, ref, ...props }) {
  const root = useRoot()
  const parent = useContext(ParentContext)
  const applied = useRef({ object: null, props: {}, restore: {} })
  const handlers = useRef({})
  const interactive = Object.keys(props).some((key) => HANDLERS.has(key) && props[key])

  useImperativeHandle(ref, () => object, [object])

  // Children run their effects first, so geometry and material are in place before the mesh joins the scene
  useLayoutEffect(() => {
    const detach = attachTo(parent, object, attach)
    root.invalidate()
    return () => {
      detach?.()
      root.invalidate()
    }
  }, [root, parent, object, attach])

  // Frees GPU memory on unmount. three.js re-uploads if the object is shown again (StrictMode, Suspense)
  useLayoutEffect(() => {
    if (owned) return () => object.dispose?.()
  }, [object, owned])

  useLayoutEffect(() => {
    if (!interactive) return
    root.events.handlers.set(object, handlers)
    return () => root.events.forget(object)
  }, [root, object, interactive])

  // Applies only what changed, and puts back the original value of props that were removed
  useLayoutEffect(() => {
    if (applied.current.object !== object) applied.current = { object, props: {}, restore: {} }
    const { props: before, restore } = applied.current
    const nextHandlers = {}
    let changed = false

    for (const key in before) {
      if (props[key] === undefined && restore[key]) {
        restore[key]()
        delete restore[key]
        changed = true
      }
    }
    for (const key in props) {
      const value = props[key]
      if (HANDLERS.has(key)) {
        nextHandlers[key] = value
      } else if (value !== undefined && !same(value, before[key])) {
        const undo = applyProp(object, key, value)
        restore[key] ??= undo
        changed = true
      }
    }

    handlers.current = nextHandlers
    applied.current.props = props
    if (changed) root.invalidate()
  })

  return children ? createElement(ParentContext, { value: object }, children) : null
}
