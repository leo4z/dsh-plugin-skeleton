import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { parse, stringify } from 'yaml'
import pkg from '../package.json' with { type: 'json' }
import { path } from '../src/shared/protocol.ts'

const mode = process.argv[2]
assert.ok(mode === 'smoke' || mode === 'web')
const sibling = resolve('../deepseek-harness/apps/cli/lib/bin.js')
const cli = process.env.DSH_CLI || (existsSync(sibling) ? sibling : undefined)
const command = cli ? process.execPath : 'dsh'
const prefix = cli ? [cli] : []
const web = [...prefix, 'web', '--patch', resolve('scripts/local-web.patch.yml')]
const webArgs = ['--host', '127.0.0.1', '--port', '0', '--no-open']
const home = mode === 'smoke' ? mkdtempSync(join(tmpdir(), 'dsh-smoke-')) : resolve('.tmp/dsh-web')
const env = { ...process.env, DSH_HOME: home, DSH_TELEMETRY_DISABLED: '1' }

function install(target) {
  execFileSync(command, [...prefix, 'plugin', '--profile', 'web', 'add', target], {
    env, stdio: 'inherit', timeout: 120_000,
  })
}

async function probe(launchUrl, expected) {
  const signal = AbortSignal.timeout(15_000)
  const login = await fetch(launchUrl, { redirect: 'manual', signal })
  assert.equal(login.status, 303)
  const cookie = login.headers.get('set-cookie')?.split(';')[0]
  assert.ok(cookie, 'Missing Web login cookie')
  async function get(resource) {
    const url = new URL(resource, launchUrl)
    assert.equal(url.origin, launchUrl.origin)
    const response = await fetch(url, { headers: { cookie }, redirect: 'error', signal })
    assert.equal(response.status, 200, resource)
    return response
  }

  const html = await (await get('/')).text()
  const graph = /globalThis\["__DSH_BOOT__"\] = ([\s\S]*?)<\/script>/.exec(html)?.[1]
  assert.ok(graph, 'Missing Web boot graph')
  const rows = JSON.parse(graph).entries.filter(entry => entry.id === pkg.name)
  assert.equal(rows.length, 1, 'Expected one client entry in the Web boot graph')
  const bundle = await (await get(rows[0].url)).text()
  assert.ok(bundle.includes('window.__ModuleLoader__.load') && bundle.includes(pkg.name))
  assert.deepEqual(await (await get(path)).json(), { message: expected })
  console.log(`Verified packed ${pkg.name} in DSH Web, including its client bundle and Host override.`)
}

async function smoke() {
  const tarball = join(home, 'plugin.tgz')
  execFileSync(process.execPath, [process.env.npm_execpath, 'pack', '--out', tarball], {
    stdio: 'inherit', timeout: 120_000,
  })
  install(tarball)
  const root = join(home, 'profiles/web/node_modules', pkg.name)
  const read = file => readFileSync(join(root, file), 'utf8')
  for (const lang of ['zh', 'en']) {
    const { meta } = JSON.parse(read(`locale/${lang}.json`))
    assert.ok(read(meta.detail).includes('(preview.svg)'))
  }
  assert.ok(read('docs/preview.svg').includes('<svg'))
  assert.ok(read(pkg.exports['./icon']) && read(pkg.types))
  const overlay = resolve('docs/example.patch.yml')
  const [{ config }] = parse(readFileSync(overlay, 'utf8'))

  const server = spawn(command, [...web, '--patch', overlay, ...webArgs], {
    env, stdio: ['ignore', 'pipe', 'inherit'],
  })
  const closed = once(server, 'close')
  try {
    // Bound only the wait for readiness. The HTTP probe has its own deadline.
    const signal = AbortSignal.timeout(600_000)
    const output = createInterface({ input: server.stdout, signal })
    for await (const line of output) {
      const match = /^dsh web: (http:\/\/127\.0\.0\.1:\d+\/\?token=\S+)$/.exec(line)
      if (match) {
        await probe(new URL(match[1]), config.message)
        return
      }
    }
    if (signal.aborted) throw new Error('Timed out waiting for the DSH Web loopback URL')
    throw new Error('DSH Web exited before printing a loopback URL')
  } finally {
    server.kill()
    const force = setTimeout(() => server.kill('SIGKILL'), 5000)
    await closed
    clearTimeout(force)
  }
}

if (mode === 'smoke') {
  try {
    await smoke()
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
} else {
  console.log(`Development DSH_HOME: ${home}`)
  install(process.cwd())
  // Limit module watching to this plugin. The shipped base profile uses root: [].
  const overlay = resolve('.tmp/dev-hmr.yml')
  const base = pathToFileURL(process.cwd()).href
  writeFileSync(overlay, stringify([{ id: 'hmr', config: { base, root: ['lib'] } }]))
  const args = [...web, '--patch', overlay, ...process.argv.slice(3), ...webArgs]
  const server = spawn(command, args, { env, stdio: 'inherit' })
  const [code] = await once(server, 'close')
  process.exitCode = code ?? 1
}
