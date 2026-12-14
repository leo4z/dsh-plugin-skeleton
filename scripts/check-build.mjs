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
assert.equal(document.head.querySelector('style'), null, 'Styles must wait for the factory')
const materialize = () => entry.factory(id => {
  assert.ok(['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client'].includes(id),
    `Missing test provider for ${id}`)
  return require(id)
})
const client = materialize()
assert.equal(client.name, name)
assert.equal(typeof client.apply, 'function')
const styles = () => Array.from(document.head.querySelectorAll('style[data-plugin-css]'))
const sheets = styles()
assert.ok(sheets.length, 'Missing bundled client styles')
for (const style of sheets) {
  assert.equal(style.dataset.plugin, name)
  assert.ok(style.sheet.cssRules.length, 'Expected CSS rules in the injected sheet')
}
materialize()
assert.equal(styles().length, sheets.length, 'Repeated factory calls must not duplicate styles')
console.log(`Verified ${name} Host, Web factory and display resources.`)
