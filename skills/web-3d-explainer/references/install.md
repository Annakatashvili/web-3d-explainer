# Installing on different kinds of sites

Tested so far: plain HTML and Astro 7. The other sections are guidance that has not been tried yet, so test more carefully there and tell the owner.

Every setup needs the same three things: the `explainer/` folder served as plain files, the stylesheet and loader on the page, and the snippet in the HTML. Do not run the folder through a bundler. The files import each other by relative path.

The JavaScript is about 285 KB compressed and loads only near the section. Files must be served over http(s); opening a page by double-clicking does not work, because browsers block modules there. For a quick look: `python3 -m http.server`.

## Astro

Put the folder in `public/explainer/`. Make the snippet a component, for example `src/components/Explainer.astro`, and pass the text in as props if the page already has it in a list. Add `is:inline` so that Astro leaves the loader alone:

```astro
<link rel="stylesheet" href="/explainer/explainer.css" />
<script is:inline type="module" src="/explainer/load.js"></script>
```

If the site sets `base`, include it in both paths. Put your `--ex-…` colours in a normal `<style>` in the component.

## Next.js and other React sites

Put the folder in `public/explainer/`. It brings its own copy of React, which runs separately from the site's and does not clash with it. The markup changes after loading, so render it once and keep React from touching it again: put the snippet in one element with `dangerouslySetInnerHTML` (your own fixed HTML only, never visitor input) and start it from an effect:

```jsx
useEffect(() => {
  let stop, left = false
  import(/* webpackIgnore: true */ '/explainer/stage.js')
    .then((stage) => stage.start(ref.current.querySelector('[data-explainer]')))
    .then((running) => { if (left) running.stop(); else stop = running.stop })
    .catch(console.error)
  return () => { left = true; stop?.() }
}, [])
```

This starts at once. To wait until the visitor is near, use an IntersectionObserver as `load.js` does. If the site already uses react-three-fiber, build the model with that instead of adding this folder.

## WordPress

Upload the folder to the child theme, load the two files with `wp_enqueue_style` and `wp_enqueue_script_module` (WordPress 6.5 or newer), and paste the snippet into a Custom HTML block. Some roles have `style`, `button` or `data-` attributes removed when saving, so check the published HTML.

## Webflow, Squarespace, Wix, Framer

These usually cannot host a folder of script files. Host `explainer/` on a static host the owner controls that allows use from other sites (CORS), then use the full address in the two tags and paste the snippet into an embed block. Say plainly that the page then depends on that second host. Check that the plan allows custom code.

## Pages that change without a full reload

`load.js` looks for sections once. After new content appears, call `scan()`, which `load.js` exports. To clean up before a section is removed, use `start(section)` from `stage.js` yourself and call the `stop()` it returns.

## Strict security headers (Content-Security-Policy)

There are no inline scripts and no outside servers. `script-src 'self'` is enough for the code. The colours use `style="--part: …"`, which needs inline styles to be allowed; otherwise set `--part` for each part in the site's stylesheet.
