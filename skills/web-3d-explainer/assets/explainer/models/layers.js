// A stack of 2 to 6 slabs. The first part is the top one, as in the text beside it.
// Take one out and everything above it drops and lands crooked. Says: "this rests on that".
import * as THREE from '../vendor/three.module.min.js'
import { roundedBox } from '../shapes.js'

const FLOOR = -1.75
const UP = new THREE.Vector3(0, 1, 0)

export default function layers(count) {
  if (count < 2 || count > 6) throw new Error('The layers model needs 2 to 6 parts.')
  const step = Math.min(0.85, 3.1 / count)
  const height = step * 0.98
  const width = (i) => 2.6 + (0.3 * i) / (count - 1) // slightly wider at the bottom. Bigger steps make a jagged shadow
  const straight = new THREE.Quaternion()
  return {
    floor: FLOOR,
    turn: -0.5,
    camera: { position: [0, 2.3, 9.2], lookAt: [0, -0.4, 0], fov: 33 },
    geometries: Array.from({ length: count }, (_, i) => roundedBox(width(i), height, width(i) * 0.8, Math.min(0.1, height / 3))),
    pose(i, out) {
      const position = new THREE.Vector3(0, FLOOR + height / 2 + (count - 1 - i) * step, 0)
      if (i === out) return { position: position.setX(1.3), rotation: straight, opacity: 0 }
      if (out < 0 || i > out) return { position, rotation: straight, opacity: 1 }
      position.y -= step
      position.x = i % 2 ? -0.12 : 0.12
      return { position, rotation: new THREE.Quaternion().setFromAxisAngle(UP, i % 2 ? -0.2 : 0.24), opacity: 1, falls: true }
    },
  }
}
