# Web 3D explainer

A Claude skill that adds a small interactive 3D model to a website to explain one idea. Visitors take a part out and see what happens to the rest.

**[Try the live demo](https://annakatashvili.github.io/web-3d-explainer/)**: take apart all three models in your browser.

**On a real site:** the Digital Trifecta section on [annakatashvili.com](https://annakatashvili.com/). Take one side out of the triangle and the other two fall.

| Model | Says | When a part is taken out |
|---|---|---|
| `triangle` | Each part depends on the others | The other two fall |
| `rings` | One part links the other two | The other two slide apart |
| `layers` | This rests on that | Everything above drops |

- **No build step and no packages.** Copy a folder, paste some HTML. Nothing loads from other companies' servers.
- **Words and colours are plain HTML**, so changing or translating them needs no code.
- **Light on the page.** About 285 KB compressed, loaded only when a visitor scrolls near. It stops drawing when nothing moves.
- **Works for everyone.** Real buttons, a text line that says what happened, respect for the reduced-motion setting, and a still drawing with all the text where 3D is not available.

The skill also guides Claude through choosing the right model, matching the site's style, testing (very fast clicks included) and publishing only after the owner agrees.

## Install

**Claude Code**

```
/plugin marketplace add Annakatashvili/web-3d-explainer
/plugin install web-3d-explainer@annakatashvili
```

**Claude apps:** zip the folder `skills/web-3d-explainer` and upload it as a skill in Claude's settings, if your plan and organisation allow custom skills.

**Other agents:** point the agent to `skills/web-3d-explainer/SKILL.md`.

## Use

```
Our method has three pillars. Make the section on our homepage show that they depend on each other.
```

```
Turn the four cards on /how-it-works into a 3D stack where each layer rests on the one below.
```

Without an agent: follow step 3 in [SKILL.md](skills/web-3d-explainer/SKILL.md).

## See the examples and run the tests

```bash
python3 -m http.server 8127
```

- Examples: http://localhost:8127/examples/
- Model tests: http://localhost:8127/tests/models.html (keep the tab visible, takes about a minute)
- 3D library tests: http://localhost:8127/tests/library.html (loads React's development build and htm from esm.sh)
- File checks: `python3 -m unittest discover tests`

## What is inside

- `assets/explainer/stage.js`: light, movement, buttons and status line shared by all models
- `assets/explainer/models/`: the models
- `assets/explainer/lib/`: a small library for writing three.js scenes as React components. Inspired by [react-three-fiber](https://github.com/pmndrs/react-three-fiber), written separately. It uses only React's public features and sleeps when nothing moves
- `assets/explainer/vendor/`: React 19.3.1 and three.js 0.187.0, both MIT licensed, with their licences

## Limits

- Tested on plain HTML and Astro 7 in Chrome. The notes for other platforms have not been tried yet.
- `triangle` and `rings` need exactly three parts, `layers` two to six.
- Hosted site builders usually need the files on a separate host. See [install.md](skills/web-3d-explainer/references/install.md).
- Not meant for product viewers, games or charts.

## License

MIT. See [LICENSE](LICENSE).
