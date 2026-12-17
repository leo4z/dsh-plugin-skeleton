# dsh-plugin-skeleton

[中文](README.md) · English · [Source walkthrough in Chinese](docs/external-plugins.md)

A standalone TypeScript plugin for DeepSeek Harness. In the Web app, open **Plugins → Installed plugins → Plugin starter** and select **Read configuration**. The result **Connected · Hello from DSH!** confirms that the panel reached the plugin Host through DSH. No API key, model request or session content is involved.

## Quick start

This template targets DSH `0.3.0-rc.4` only. Use Node.js `^24.22.3 || >=26.13.1` as required by the CLI, and pnpm `11.28.5`. Run these commands from this package directory.

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run web
```

Open the full loopback URL printed by the CLI, including the login parameter. On first launch, continue past the preview notice. You can dismiss the sign-in prompt if it appears. The development server binds to a free port on `127.0.0.1` and keeps its own settings and sessions in `.tmp/dsh-web/`. Ctrl+C stops it. The script leaves your regular DSH profile and other servers alone.

`check` runs independently of a Harness checkout. For `web` and `smoke`, set `DSH_CLI` to the CLI's **JavaScript entry file**, use the built sibling checkout at `../deepseek-harness/apps/cli/lib/bin.js`, or put `dsh` on PATH. The scripts try those locations in that order. An explicit invalid path fails immediately.

`web` and `smoke` disable Computer Use by default through a [local startup patch](scripts/local-web.patch.yml). On macOS and Windows, this speeds up DSH startup from source by skipping compilation of the native components for Computer Use. To enable it, set `config.enabled` on `ui-cua` to `true` and rerun the command. The patch applies only to these scripts and is excluded from the plugin package.

| Command | Result |
| --- | --- |
| `pnpm run build` | Emits `lib/index.js`, `lib/index.d.ts` and `lib/client.js` with tsdown |
| `pnpm run watch` | Rebuilds Host and Client code on changes in a second terminal |
| `pnpm run web` | Builds and links the checkout in an isolated Web development profile |
| `pnpm run check` | Runs lint, strict type checks, Vitest, the build and artifact checks |
| `pnpm run smoke` | Packs and installs a tarball into a temporary profile, starts DSH, verifies the Web bundle and a Host override, then cleans up |
| `pnpm pack` | Rebuilds and verifies the artifacts during prepack and writes a local tarball |

## Make a change

1. With `pnpm run web` running, start `pnpm run watch` in another terminal. Edit the [Host default message](src/host/index.ts) and select **Refresh**. Change a `ui` string in the [English dictionary](locale/en.json) to see the panel remount. The development launcher adds a Host HMR overlay that watches only `lib/`.
2. Stop the server and run `pnpm run web --patch docs/example.patch.yml`. **Read configuration** now returns the Chinese greeting in the [example overlay](docs/example.patch.yml). The overlay selects the row by `id` and replaces its entire `config`. Keep secrets out of this browser-visible message.
3. To rename the plugin, change `name` in [package.json](package.json), [the shared module](src/shared/protocol.ts) and [the bundle patch](cordis.patch.yml). Pick a unique, stable row `id` and target it in the example overlay. Quote scoped package names in YAML, for example `'@team/dsh-demo'`. Update the description, icon, both dictionaries and detail documents. Run `check` and `smoke`. If you launched under the old name, remove that installation from the development profile's Plugins page.

## Entry points

| File | Responsibility |
| --- | --- |
| [cordis.patch.yml](cordis.patch.yml) | Inserts the package root into the Loader tree |
| [src/host/index.ts](src/host/index.ts) | Validates a nonempty `message` with Schemastery and registers a read-only GET route with Connection |
| [src/shared/protocol.ts](src/shared/protocol.ts) | Shares the package name, route, response type and validator |
| [src/client/index.ts](src/client/index.ts) | Registers translations and the `plugins.bundle.config` slot entry keyed by package name |
| [src/client/components/StatusPanel.tsx](src/client/components/StatusPanel.tsx) | Handles progress, success, retry and cancellation on unmount |
| [src/client/styles/statusPanel.css](src/client/styles/statusPanel.css) | Import with `import './styles/statusPanel.css'`. The build embeds CSS in `meta().stylesheets` in `lib/client.js`. The DSH renderer installs and removes the styles |
| [tsdown.config.ts](tsdown.config.ts) | Emits Node ESM and a lazy browser factory for the DSH loader |

## Install into your own profile

The following steps persist changes to your Web profile. Run `pnpm run build`, then choose this package directory in **Plugins → Add plugin** or run the CLI from here. You can substitute `node ../deepseek-harness/apps/cli/lib/bin.js` for `dsh` when using a local build.

```sh
dsh plugin --profile web add .
dsh web --dump-config
dsh web --no-open
```

A directory install links to your checkout. Moving the directory breaks that link. Alternatively, pass the absolute path of the tarball created by `pnpm pack` in place of `.`. To uninstall, run `dsh plugin --profile web remove dsh-plugin-skeleton`. Restart the affected server after replacing an installation or editing the manifest, exports or bundle patch.

The template sets `private: true` by default. Before publishing, choose your own package name, version, license and compatibility range and inspect the packed files. Only the Web profile on the local DSH release above has been verified.
