import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import { JSDOM } from 'jsdom'
import { parse } from 'yaml'
import pkg from '../package.json' with { type: 'json' }

const require = createRequire(import.meta.url)
const { name, dsh } = pkg
const read = file => readFileSync(file, 'utf8')
const [{ insert }] = parse(read(dsh.bundle.patch))
assert.equal(insert[0].name, name, 'Patch must reference this package')
assert.ok(insert[0].id)
const host = await import(name)
assert.equal(host.name, name)
assert.equal(typeof host.apply, 'function')
assert.ok(statSync(pkg.types).size)

const icon = require.resolve(`${name}/icon`)
assert.ok(statSync(icon).size <= 256 * 1024)
assert.match(read(icon), /^<svg\b/)
const dicts = ['en', 'zh'].map(lang => {
  const { meta, ui } = require(`${name}/locale/${lang}.json`)
  assert.ok(meta.title && meta.description && read(meta.detail).trim())
  return Object.keys(ui).sort()
})
assert.deepEqual(...dicts, 'Translation keys must match')

// Run the classic script without Node globals, then materialize its factory separately.
const { document } = new JSDOM().window
const registrations = []
const file = require.resolve(`${name}/client`)
runInNewContext(read(file), {
  document,
  window: { __ModuleLoader__: { load: entry => registrations.push(entry) } },
}, { filename: file, timeout: 2000 })
assert.equal(registrations.length, 1)
const [entry] = registrations
assert.equal(entry.id, name)
const client = entry.factory(id => {
  assert.ok(['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client'].includes(id),
    `Missing test provider for ${id}`)
  return require(id)
})
assert.equal(client.name, name)
assert.equal(typeof client.apply, 'function')
const { stylesheets } = entry.meta()
assert.ok(Object.keys(stylesheets).length, 'Missing bundled client styles')
for (const [path, sheet] of Object.entries(stylesheets)) {
  const css = sheet.text()
  assert.equal(css, read(path), `Stale stylesheet: ${path}`)
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  assert.ok(style.sheet.cssRules.length, `Expected CSS rules in ${path}`)
  style.remove()
}
assert.equal(document.head.querySelector('style'), null, 'Only the DSH renderer should install styles')
console.log(`Verified ${name} Host, Web factory and display resources.`)
