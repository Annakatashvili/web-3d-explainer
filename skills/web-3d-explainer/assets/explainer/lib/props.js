// Applies React props to three.js objects, and remembers how to undo them.

const COLOR_MAPS = new Set(['map', 'emissiveMap', 'sheenColorMap', 'specularColorMap'])

/** Finds where a prop lives. 'material-color' on a mesh resolves to [mesh.material, 'color']. */
export function resolve(object, path) {
  if (path in object || !path.includes('-')) return [object, path]
  const parts = path.split('-')
  const key = parts.pop()
  let target = object
  for (const part of parts) {
    target = target[part]
    if (target === null || typeof target !== 'object') {
      throw new Error(`react-three-lite: cannot set "${path}" because "${part}" is not an object.`)
    }
  }
  return [target, key]
}

const isMath = (v) => v !== null && typeof v === 'object' && typeof v.set === 'function' && typeof v.copy === 'function'

function write(target, key, value) {
  const current = target[key]

  if (current?.isLayers) {
    if (value?.isLayers) current.mask = value.mask
    else current.set(value)
  } else if (isMath(current) && value?.constructor === current.constructor) {
    current.copy(value)
  } else if (isMath(current) && Array.isArray(value)) {
    // Matrix.set is row-major while arrays are column-major, so matrices use fromArray
    if (current.isMatrix3 || current.isMatrix4) current.fromArray(value)
    else current.set(...value)
  } else if (current?.isColor) {
    current.set(value)
  } else if (isMath(current) && typeof value === 'number') {
    if (current.setScalar) current.setScalar(value)
    else current.set(value)
  } else {
    // Colour textures are authored in sRGB. An explicit colorSpace on the texture wins
    if (value?.isTexture && COLOR_MAPS.has(key) && value.colorSpace === '') {
      value.colorSpace = 'srgb'
      value.needsUpdate = true
    }
    target[key] = value
    // Adding or removing a texture changes the shader, so the material has to be rebuilt
    if (target.isMaterial && !!current !== !!value && (current?.isTexture || value?.isTexture)) target.needsUpdate = true
  }
}

/** Sets a prop and returns a function that restores the value it had before. */
export function applyProp(object, path, value) {
  const [target, key] = resolve(object, path)
  if (!(key in target)) console.warn(`react-three-lite: "${path}" does not exist on ${object.type || object.constructor.name}. Typo?`)

  const before = target[key]
  let restore
  if (before?.isLayers) {
    const mask = before.mask
    restore = () => void (before.mask = mask)
  } else if (isMath(before)) {
    const copy = before.clone()
    restore = () => void before.copy(copy)
  } else {
    restore = () => write(target, key, before)
  }

  write(target, key, value)
  return restore
}

/** Same value, or arrays with the same items, so position={[0, 1, 0]} is not re-applied every render. */
export function same(a, b) {
  if (Object.is(a, b)) return true
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => Object.is(v, b[i]))
}

/** Places `object` on `parent` and returns a function that takes it off again. */
export function attachTo(parent, object, attach) {
  if (typeof attach === 'function') return attach(parent, object)

  const slot = attach ?? (object.isMaterial ? 'material' : object.isBufferGeometry ? 'geometry' : object.isFog || object.isFogExp2 ? 'fog' : null)

  if (slot === null) {
    if (!object.isObject3D || !parent.isObject3D) {
      throw new Error(`react-three-lite: ${object.constructor.name} needs an "attach" prop, for example attach="map".`)
    }
    parent.add(object)
    return () => {
      if (object.parent === parent) parent.remove(object)
    }
  }

  // attach="material-0" builds an array of materials
  const indexed = /^(.+)-\d+$/.exec(slot)
  if (indexed) {
    const [owner, key] = resolve(parent, indexed[1])
    if (!Array.isArray(owner[key])) owner[key] = []
  }

  const [target, key] = resolve(parent, slot)
  const before = target[key]
  write(target, key, object)
  return () => {
    if (target[key] === object) write(target, key, before)
  }
}
