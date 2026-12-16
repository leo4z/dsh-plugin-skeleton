/// <reference types="node" />

import { isBuiltin } from 'node:module'
import { relative, sep } from 'node:path'
import { defineConfig } from 'tsdown'
import pkg from './package.json' with { type: 'json' }

const { name, dsh, peerDependencies } = pkg
const styles = new Map<string, string>()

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
    css: false, // Expose imported styles through the Web module metadata.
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
    }, {
      name: 'dsh-client-css',
      transform(css, id) {
        if (!id.endsWith('.css')) return
        styles.set(id, css)
        return { code: 'export {};', moduleType: 'js', moduleSideEffects: 'no-treeshake' }
      },
    }],
    outputOptions: {
      entryFileNames: 'client.js',
      // A classic script registers a lazy factory. Only the shell supplies require.
      banner: `window.__ModuleLoader__.load({ id: ${JSON.stringify(name)}, factory(require) {`,
      intro: 'var module = { exports: {} }; var exports = module.exports;',
      footer(chunk) {
        // Use only this chunk's imports, including when a watch rebuild drops a stylesheet.
        const sheets = Object.keys(chunk.modules).flatMap(id => {
          const css = styles.get(id)
          if (css === undefined) return []
          const path = relative(import.meta.dirname, id).split(sep).join('/')
          return [`${JSON.stringify(path)}: { text: () => ${JSON.stringify(css)} }`]
        })
        return `return module.exports; }, meta: () => ({ stylesheets: { ${sheets.join(', ')} } }) });`
      },
    },
  },
])
