/// <reference types="node" />

import { isBuiltin } from 'node:module'
import { defineConfig } from 'tsdown'
import pkg from './package.json' with { type: 'json' }

const { name, dsh, peerDependencies } = pkg
// Only exact requests supplied by the Web shell or declared on the client graph.
const shared = new Set<string>([
  'react', 'react/jsx-runtime', 'react-dom', 'react-dom/client',
  ...dsh.client.external,
])

export default defineConfig([
  {
    name: 'host',
    entry: { index: 'src/host/index.ts' },
    outDir: 'lib',
    platform: 'node',
    target: 'es2024',
    format: 'esm',
    fixedExtension: false,
    dts: true,
    clean: !process.argv.includes('--watch'),
    deps: { neverBundle: Object.keys(peerDependencies) },
  },
  {
    name: 'client',
    entry: { client: 'src/client/index.ts' },
    outDir: 'lib',
    inputOptions: { platform: 'browser' },
    target: 'es2024',
    format: 'cjs',
    dts: false,
    clean: false,
    deps: {
      neverBundle: id => shared.has(id),
      alwaysBundle: id => !shared.has(id),
    },
    plugins: [{
      name: 'dsh-client-imports',
      resolveId(id) {
        if (isBuiltin(id) || (id.startsWith('@deepseek-ai/') && !shared.has(id))) {
          this.error(`Unsupported Web import "${id}". Use import type or a declared client module.`)
        }
      },
    }],
    outputOptions: {
      entryFileNames: 'client.js',
      // A classic script registers a lazy factory. Only the shell supplies require.
      banner: `window.__ModuleLoader__.load({ id: ${JSON.stringify(name)}, factory(require) {`,
      intro: 'var module = { exports: {} }; var exports = module.exports;',
      footer: 'return module.exports; } });',
    },
  },
])
