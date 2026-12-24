import * as THREE from './vendor/three.module.min.js'

/** A box with soft edges: a sphere's corners pulled apart to the size of the box. */
export function roundedBox(width, height, depth, radius) {
  const geometry = new THREE.BoxGeometry(1, 1, 1, 15, 15, 15) // odd, so no point sits on a middle line
  const { position, normal } = geometry.attributes
  const p = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    const [x, y, z] = [Math.sign(p.x), Math.sign(p.y), Math.sign(p.z)]
    p.normalize()
    normal.setXYZ(i, p.x, p.y, p.z)
    position.setXYZ(
      i,
      x * (width / 2 - radius) + p.x * radius,
      y * (height / 2 - radius) + p.y * radius,
      z * (depth / 2 - radius) + p.z * radius,
    )
  }
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}
