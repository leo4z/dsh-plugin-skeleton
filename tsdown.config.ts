/// <reference types="node" />

import { isBuiltin } from 'node:module'
import { relative, sep } from 'node:path'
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
    css: false, // dsh-client-css embeds styles in the Web factory.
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
        // DSH removes styles by package. Use the relative path to distinguish same-named sheets.
        const tagId = `${name}/${relative(import.meta.dirname, id).split(sep).join('/')}`
        const selector = `style[data-plugin-css=${JSON.stringify(tagId)}]`
        return {
          moduleType: 'js',
          moduleSideEffects: true,
          code: `
            if (typeof document !== 'undefined' && !document.querySelector(${JSON.stringify(selector)})) {
              const style = document.createElement('style')
              style.dataset.plugin = ${JSON.stringify(name)}
              style.dataset.pluginCss = ${JSON.stringify(tagId)}
              style.textContent = ${JSON.stringify(css)}
              document.head.append(style)
            }
          `,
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
