// Finds every [data-explainer] section and loads the 3D files only when a visitor gets near it.
// If anything fails, the still drawing and all the text stay in place.
const observer = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue
      observer.unobserve(target)
      import('./stage.js').then((stage) => stage.start(target)).catch(console.error)
    }
  },
  { rootMargin: '500px' },
)

export function scan(root = document) {
  root.querySelectorAll('[data-explainer]').forEach((section) => observer.observe(section))
}
scan()
