# Writing a new model

A model is one file in `explainer/models/`. Its file name is the value of `data-explainer`. It exports a function that gets the number of parts and returns this:

```js
import * as THREE from '../vendor/three.module.min.js'
import { roundedBox } from '../shapes.js' // width, height, depth, edge radius

export default function example(count) {
  if (count !== 2) throw new Error('The example model needs exactly 2 parts.')
  return {
    floor: -1.75,                    // height of the shadow
    turn: -0.36,                     // optional: turns the whole model towards the viewer
    camera: { position: [0, 1.3, 9.2], lookAt: [0, -0.3, 0], fov: 33 },
    geometries: [roundedBox(3, 0.6, 0.6, 0.15), roundedBox(0.6, 0.6, 3, 0.15)], // one for each part
    pose(i, out) {                   // where part i belongs while part `out` is missing (-1: none)
      return {
        position: new THREE.Vector3(),
        rotation: new THREE.Quaternion(),
        opacity: i === out ? 0 : 1,  // the missing part must return 0, all others 1
        falls: false,                // true: drops with a small bounce instead of gliding
      }
    },
    adjust(mesh) {},                 // optional: corrects a part during the movement, such as keeping it above the floor
  }
}
```

The stage works out the movement between any two poses, so `pose` has to give the same answer every time and must not remember earlier clicks.

## What makes a model work

- **Decide what happens to the others first**, then choose the shape. The end positions carry the message.
- **It should look true.** Parts that hold each other up must touch. Parts must not pass through each other on the way. Say it in the sentence only if the model shows it.
- **Keep parts apart after they move.** For every missing part, check from the front that no remaining part hides another.
- **Keep it in view.** The view is about as wide as it is tall. Parts that slide sideways need a camera further back.
- **Few, thick, rounded shapes.** Thin parts vanish on phones, and sharp boxes look like planks.
- Avoid shapes with an unwanted meaning. Three interlocked triangles, for example, are also an extremist symbol.

Draw a matching still picture in the snippet (`data-still`). To show one bar over another in a flat drawing, draw half of the first bar again on top.

## Check it

If you have the full repository, add the model to `tests` in `tests/models.js` with a snippet of the same name, start a server in the repository folder, and open `tests/models.html`. It clicks everything, including very fast clicks. Then look at a screenshot for each missing part, at desktop and phone width.
