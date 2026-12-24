---
name: web-3d-explainer
description: Adds a small interactive 3D model to a website that explains one idea, such as three parts that depend on each other, a missing link, or layers that rest on a foundation. Visitors take a part out and see what happens to the rest. Ships three ready-made models (triangle, rings, layers) with no build step, no packages and no outside servers, and covers matching the site's style, testing, and publishing safely. Use it whenever someone wants a 3D or interactive visual for a framework, method, concept, "our three pillars", or a portfolio or landing page section, mentions three.js or react-three-fiber for a website section, or asks to make a flat diagram or row of cards on a site more engaging, even if they do not say "3D".
---

# Web 3D explainer

Turn one idea on a web page into a 3D model people can take apart. The model has to argue something: when a part goes missing, what happens to the others *is* the message. If removing a part would show nothing, a drawing or plain text serves the page better, so say that instead of building.

Not for product viewers, games, floor plans, 3D printing or charts.

## 1. Find the argument, then pick the model

Read the page and write the idea in one sentence. Choose by what should happen when a part is removed:

| The idea | Model | Parts | When one is taken out |
|---|---|---|---|
| Each part depends on the others | `triangle` | 3 | The other two fall |
| One part is what links the others | `rings` | 3 | The other two slide apart |
| This rests on that | `layers` | 2 to 6, top first | Everything above drops and lands crooked |

If none fits, write a small new model: read `references/new-model.md`. The shared stage already handles light, movement, buttons and accessibility, so a new model is one short file.

Use the site's own words. Do not invent claims, figures or client names to fill a part. If the idea has no text yet, ask for it or mark it clearly as a placeholder.

## 2. Find the right spot

Prefer replacing something that already makes the same point, usually a row of cards or a flat diagram, over adding a section. Keep the heading and body text around it. Avoid the top of the page: the main message and photo should appear without waiting for 3D.

Before editing, check for unmerged branches or drafts that change the same section, and tell the owner about any overlap. They may already have a redesign waiting.

## 3. Install

1. Copy `assets/explainer/` into the folder the site serves as is (often `public/`), as `explainer/`. Keep the licence files in `vendor/`.
2. Paste `assets/snippets/<model>.html` into the page and edit the text and colours. All wording lives in this HTML, so other languages need no code change. The 3D code needs no editing.
3. Load the two files once per page:
   ```html
   <link rel="stylesheet" href="/explainer/explainer.css">
   <script type="module" src="/explainer/load.js"></script>
   ```

`references/install.md` has notes for Astro, Next.js, WordPress, hosted builders, strict security headers and sites that change pages without reloading. Read it when the site is not plain HTML.

In the snippet:

- `data-part="technology"` is the name used inside sentences, so write it as it should read there.
- `style="--part: #2f54eb"` sets the colour of the dot and the 3D part together. Copy the same colours into the still drawing.
- `data-idle` is the line shown at the start. `data-missing` is the line when a part is out. `{out}` becomes that part, `{others}` the remaining ones. Put `data-missing` on a single part to give it its own line.
- `data-take-out`, `data-put-back` and `data-label` (the description for screen readers) can be translated.
- Word lists follow the page's `lang`. Browsers lack some languages, Georgian for one, and then use commas. Set `data-and="და"` to give the word yourself. Where names change their endings inside a sentence, skip `{out}` and `{others}` and write a full `data-missing` sentence on each part.

Read the sentence for every part aloud once. A template that suits two parts often breaks on the third.

## 4. Match the site

Read the site's real colours, fonts and spacing from its stylesheet rather than guessing. Then set these on `.explainer`:

```css
.explainer { --ex-accent: var(--accent); --ex-on-accent: #fff; --ex-muted: var(--ink-2); --ex-line: var(--line); --ex-gap: 3rem; }
```

Fonts are inherited. Pick part colours that are easy to tell apart and visible on the background: near-black disappears on a dark page, pale grey on a white one.

## 5. Test on a copy

Work on a branch or a local copy, never straight on the live site. Remove analytics scripts from local copies so that test visits do not count, and do not submit real forms.

Build the full site, open the page and check:

- Every button and a direct click on each part, at desktop and phone width (375 px). The page must not scroll sideways.
- **Fast clicks.** Click "take out" and "put back" with 30 to 300 ms between them. Waiting politely between clicks hides animations that freeze half-way. The section has `data-state="still"` when nothing moves, so wait for that and then take a screenshot.
- No 3D files are requested before the visitor scrolls near the section.
- No errors in the browser console and no missing files.
- With JavaScript off, the still drawing and all the text are there.

Look at the screenshots, not only the test results. Bars hiding each other, cropped parts and jagged shadows all pass automated checks.

If the site already scrolls sideways on phones, check whether that was there before you, then offer the fix separately.

## 6. Publish

Show the owner the result and get a clear yes before anything goes live. Upload a branch first where the host builds a test link, check it there, then merge. Say that anyone with a test link can usually open it.

After publishing, check the live page itself, fast clicks included. Browsers and hosts may keep old copies of the 3D files for hours: if you change them later, rename the folder (`explainer-2/`) so that everyone gets the new version.

Tell the owner what changed, what was tested and what was not, for example a real phone.
