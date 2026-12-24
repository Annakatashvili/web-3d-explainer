// Finds every [data-explainer] section and loads the 3D files only when a visitor gets near it.
// If anything fails, the still drawing and all the text stay in place.

// Everything stage.js needs. Naming the files here lets the browser fetch them together instead of discovering them
// one after another. A file missing from this list still loads, only later. tests/test_files.py keeps the list complete.
const files = [
  'stage.js', 'shapes.js',
  'lib/index.js', 'lib/canvas.js', 'lib/context.js', 'lib/controls.js', 'lib/element.js', 'lib/events.js', 'lib/hooks.js',
  'lib/props.js', 'lib/root.js',
  'vendor/react.js', 'vendor/react-dom.js', 'vendor/react-dom-client.js', 'vendor/scheduler.js',
  'vendor/three.module.min.js', 'vendor/three.core.min.js', 'vendor/OrbitControls.js', 'vendor/RoomEnvironment.js',
]
const asked = new Set()
function fetchTogether(names) {
  for (const name of names) {
    if (asked.has(name)) continue
    asked.add(name)
    document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: new URL(name, import.meta.url) }))
  }
}

const observer = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue
      observer.unobserve(target)
      fetchTogether([...files, `models/${target.dataset.explainer}.js`])
      import('./stage.js').then((stage) => stage.start(target)).catch(console.error)
    }
  },
  { rootMargin: '500px' },
)

const seen = new WeakSet() // so that a second scan does not start a section twice
export function scan(root = document) {
  for (const section of root.querySelectorAll('[data-explainer]')) {
    if (seen.has(section)) continue
    seen.add(section)
    observer.observe(section)
  }
}
scan()
