import { use, useLayoutEffect, useRef, useSyncExternalStore } from '../vendor/react.js'
import { useRoot } from './context.js'

const everything = (state) => state

/**
 * Reads the canvas state: gl, scene, camera, size, invalidate, set.
 * Select single values, useThree((s) => s.camera), so you only re-render when that value changes.
 */
export function useThree(selector = everything) {
  const root = useRoot()
  const get = () => selector(root.state)
  return useSyncExternalStore(root.subscribe, get, get)
}

/**
 * Runs before every frame: useFrame((state, delta, elapsed) => { ... }).
 *   order    lower runs first
 *   passive  only join frames that happen anyway, without keeping the loop awake
 */
export function useFrame(callback, { order = 0, passive = false } = {}) {
  const root = useRoot()
  const latest = useRef(callback)
  useLayoutEffect(() => {
    latest.current = callback
  })
  useLayoutEffect(() => root.addFrame({ callback: latest, order, passive }), [root, order, passive])
}

const cache = new Map() // Loader class -> Map(url -> promise)

function load(Loader, url, configure) {
  let entries = cache.get(Loader)
  if (!entries) cache.set(Loader, (entries = new Map()))
  let promise = entries.get(url)
  if (!promise) {
    const loader = new Loader()
    configure?.(loader)
    promise = loader.loadAsync(url).catch((cause) => {
      throw new Error(`react-three-lite: could not load ${url}`, { cause })
    })
    // Handled by whoever reads it. This only avoids an "unhandled" report for preloads
    promise.catch(() => {})
    entries.set(url, promise)
  }
  return promise
}

/**
 * Loads a model or texture once and caches it. Suspends while loading.
 * After a failure, call useLoader.clear(Loader, url) to allow another attempt.
 */
export function useLoader(Loader, url, configure) {
  return use(load(Loader, url, configure))
}
useLoader.preload = (Loader, url, configure) => void load(Loader, url, configure)
useLoader.clear = (Loader, url) => void cache.get(Loader)?.delete(url)
