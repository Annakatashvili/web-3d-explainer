// Runs every ready-made model in the browser with real clicks. Keep the tab visible while it runs.
import { start } from '../skills/web-3d-explainer/assets/explainer/stage.js'

const assets = '../skills/web-3d-explainer/assets/'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const until = async (condition, message, ms = 6000) => {
  for (const end = performance.now() + ms; performance.now() < end; await wait(20)) if (condition()) return
  throw new Error(message)
}
const check = (condition, message) => {
  if (!condition) throw new Error(message)
}

async function run(name) {
  const stage = document.getElementById('stage')
  stage.innerHTML = await (await fetch(`${assets}snippets/${name}.html`)).text()
  const section = stage.firstElementChild
  const buttons = [...section.querySelectorAll('[data-part] button')]
  const status = section.querySelector('[data-status]')
  check(buttons.every((b) => b.hidden), 'buttons are hidden until the 3D view works')
  section.scrollIntoView({ block: 'center' })

  const { meshes, stop } = await start(section)
  await until(() => section.dataset.state === 'still' && !buttons[0].hidden, 'the 3D view starts')
  const settled = () => until(() => section.dataset.state === 'still', 'the movement ends')
  const places = () => meshes.current.map((m) => m.position.toArray().map((n) => n.toFixed(3)).join())
  const home = places().join(' ')
  const complete = () => {
    check(places().join(' ') === home, 'every part is back in its place')
    check(meshes.current.every((m) => m.visible && m.material.opacity === 1 && !m.material.transparent), 'every part is solid again')
  }

  for (const [i, button] of buttons.entries()) {
    button.click()
    await wait(50)
    check(button.getAttribute('aria-pressed') === 'true' && button.firstChild.textContent === 'Put it back', 'the button shows its state')
    check(status.textContent && !/[{}]/.test(status.textContent), `the status line is filled in: ${status.textContent}`)
    await settled()
    check(meshes.current.every((m, j) => m.visible === (j !== i)), `only part ${i + 1} is gone`)
    button.click()
    await wait(50)
    await settled()
    complete()
  }

  // Impatient visitors: clicks that arrive before the movement has ended
  for (const gap of [0, 30, 150, 400]) {
    for (const button of buttons) {
      button.click()
      await wait(gap)
      button.click()
      await wait(gap)
    }
    await wait(50)
    await settled()
    complete()
  }
  for (const button of [...buttons, ...buttons]) {
    button.click()
    await wait(120)
  }
  await settled()
  check(meshes.current.filter((m) => !m.visible).length === 1, 'jumping between parts leaves exactly one out')

  stop()
  await wait(50)
  check(!section.querySelector('canvas') && section.querySelector('[data-still]').style.display === '', 'stopping brings the still drawing back')
  check(buttons.every((b) => b.hidden), 'stopping hides the buttons')
}

async function translated() {
  const stage = document.getElementById('stage')
  stage.innerHTML = await (await fetch(`${assets}snippets/triangle.html`)).text()
  const section = stage.firstElementChild
  const { stop } = await start(section)
  const button = section.querySelector('[data-part] button')
  const status = section.querySelector('[data-status]')
  const sentence = async (lang, and) => {
    document.documentElement.lang = lang
    if (and) section.dataset.and = and
    else delete section.dataset.and
    button.click()
    await wait(50)
    const text = status.textContent
    button.click()
    await wait(50)
    return text
  }
  try {
    await until(() => !button.hidden, 'the 3D view starts')
    check((await sentence('de')).includes('people und process'), 'uses the language of the page')
    check(!(await sentence('xx')).includes(' and '), 'an unknown language does not fall back to English')
    check((await sentence('ka', 'და')).includes('people და process'), 'uses the word given in data-and')
  } finally {
    document.documentElement.lang = 'en'
    stop()
  }
}

let failed = 0
const tests = { triangle: () => run('triangle'), rings: () => run('rings'), layers: () => run('layers'), translated }
for (const [name, test] of Object.entries(tests)) {
  const line = document.getElementById('results').appendChild(document.createElement('li'))
  try {
    await test()
    line.textContent = `${name}: passed`
  } catch (error) {
    failed++
    line.className = 'fail'
    line.textContent = `${name}: ${error.message}`
  }
}
document.getElementById('summary').textContent = `${Object.keys(tests).length - failed} of ${Object.keys(tests).length} passed`
