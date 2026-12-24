// Three bars that hold each other up: at every corner one bar rests on the next.
// Take one out and the other two fall. Says: "each part depends on the others".
import * as THREE from '../vendor/three.module.min.js'
import { roundedBox } from '../shapes.js'

const SIDE = 3.2 // corner to corner
const BAR = 0.6 // thickness
const OVER = 0.4 // how far a bar reaches past the corners
const LENGTH = SIDE + 2 * OVER
const DEPTH = 0.34 // half the front-to-back step where two bars cross
const FLOOR = -1.75
const HEIGHT = (SIDE * Math.sqrt(3)) / 2
const BASE = FLOOR + OVER * (Math.sqrt(3) / 2) + BAR / 4 // the two sloping bars are the feet

const UP = new THREE.Vector3(0, 1, 0)
const FRONT = new THREE.Vector3(0, 0, 1)

/** Turns a bar so that it runs along `direction` with one face towards `face`. */
function turn(direction, face) {
  const x = new THREE.Vector3().crossVectors(face, direction).normalize()
  const y = new THREE.Vector3().crossVectors(direction, x)
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, direction))
}

const LEFT = new THREE.Vector3(-SIDE / 2, BASE, 0)
const RIGHT = new THREE.Vector3(SIDE / 2, BASE, 0)
const TOP = new THREE.Vector3(0, BASE + HEIGHT, 0)

const STANDING = [[LEFT, RIGHT], [RIGHT, TOP], [TOP, LEFT]].map(([from, to]) => {
  // Every bar starts in front of its neighbour and ends behind the next one
  const direction = to.clone().sub(from).addScaledVector(FRONT, -2 * DEPTH).normalize()
  const position = from.clone().add(to).multiplyScalar(0.5)
  const outward = position.clone().sub(new THREE.Vector3(0, BASE + HEIGHT / 3, 0)).normalize()
  return { position, outward, rotation: turn(direction, FRONT) }
})

const axis = new THREE.Vector3()

export default function triangle(count) {
  if (count !== 3) throw new Error('The triangle model needs exactly 3 parts.')
  const bar = roundedBox(BAR, BAR, LENGTH, 0.17)
  return {
    floor: FLOOR,
    turn: -0.36,
    camera: { position: [0, 1.3, 9.2], lookAt: [0, -0.3, 0], fov: 33 },
    geometries: [bar, bar, bar],
    pose(i, out) {
      const { position, outward, rotation } = STANDING[i]
      if (out < 0) return { position, rotation, opacity: 1 }
      if (i === out) {
        return { position: position.clone().addScaledVector(outward, 0.5).addScaledVector(FRONT, 0.9), rotation, opacity: 0 }
      }
      // Two bars lie on the floor, one in front and one behind, so that both stay visible
      const front = i === 0 || (i === 2 && out === 0)
      const [x, z, angle] = front ? [-0.15, 0.6, 0.16] : [0.25, -0.85, -0.22]
      const direction = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle))
      if (i > 0) direction.negate() // the shorter way down for the sloping bars
      return { position: new THREE.Vector3(x, FLOOR + BAR / 2, z), rotation: turn(direction, UP), opacity: 1, falls: true }
    },
    /** Keeps a turning bar on top of the floor. */
    adjust(mesh) {
      const steep = Math.min(1, Math.abs(axis.set(0, 0, 1).applyQuaternion(mesh.quaternion).y))
      const lowest = FLOOR + (LENGTH / 2) * steep + (BAR / 2) * Math.sqrt(1 - steep * steep)
      mesh.position.y = Math.max(mesh.position.y, lowest)
    },
  }
}
