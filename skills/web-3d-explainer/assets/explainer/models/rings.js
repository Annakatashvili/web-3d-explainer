// Borromean rings: no two rings are linked to each other, yet all three hold together.
// Take one out and the other two slide apart. Says: "the third part is what links the other two".
import * as THREE from '../vendor/three.module.min.js'

const LONG = 1.6
const SHORT = 0.94
const TUBE = 0.22
const SLIDE = [0.85, -1.35] // how far the sliding ring and the other one move
const TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0.62, 0.12))

const RINGS = [
  { long: [1, 0, 0], short: [0, 1, 0] },
  { long: [0, 1, 0], short: [0, 0, 1] },
  { long: [0, 0, 1], short: [1, 0, 0] },
].map(({ long, short }) => ({ long: new THREE.Vector3(...long), short: new THREE.Vector3(...short) }))

class Ellipse extends THREE.Curve {
  constructor({ long, short }) {
    super()
    this.long = long
    this.short = short
  }
  getPoint(t, target = new THREE.Vector3()) {
    const angle = t * Math.PI * 2
    return target.set(0, 0, 0).addScaledVector(this.long, LONG * Math.cos(angle)).addScaledVector(this.short, SHORT * Math.sin(angle))
  }
}

export default function rings(count) {
  if (count !== 3) throw new Error('The rings model needs exactly 3 parts.')
  return {
    floor: -2.1,
    camera: { position: [0, 1.1, 10.6], lookAt: [0, -0.15, 0], fov: 33 },
    geometries: RINGS.map((ring) => new THREE.TubeGeometry(new Ellipse(ring), 160, TUBE, 32, true)),
    pose(i, out) {
      const position = new THREE.Vector3()
      if (out >= 0 && i !== out) {
        // The ring after the missing one lies inside the other, so it can slide out along its own long axis
        const slider = (out + 1) % 3
        position.copy(RINGS[slider].long).multiplyScalar(SLIDE[i === slider ? 0 : 1]).applyQuaternion(TILT)
      }
      return { position, rotation: TILT, opacity: i === out ? 0 : 1 }
    },
  }
}
