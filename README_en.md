# dsh-plugin-skeleton

[中文](README.md) · English

`dsh-plugin-skeleton` is a TypeScript starter template for external DeepSeek Harness (DSH) plugins. You can adapt the example plugin to your needs and use the included scripts to build, debug, and test it.

The example shows how to register a Host endpoint and call it from a Web panel to read and display the plugin’s configuration.

## Quick start

This template targets DSH `0.4.0-alpha.1`. Install Node.js `^24.22.3 || >=26.13.1` and pnpm `11.28.5`.

**Both `web` and `smoke` require the DSH CLI.** To build it from source, clone `deepseek-harness` alongside this project. In the `deepseek-harness` repository, check out the `dsh-v0.4.0-alpha.1` tag to match the version required by the plugin. Then run `pnpm install` followed by `pnpm run build` from the repository root. The scripts will automatically find the built CLI at `../deepseek-harness/apps/cli/lib/bin.js`.

If you already have the DSH CLI, you can skip the source build. The scripts first look for the **JavaScript entry file** specified by `DSH_CLI`, then the sibling build above, and finally `dsh` on `PATH`. An invalid `DSH_CLI` path causes an immediate error.

Run the following commands from the **plugin project root**. To install dependencies and check the plugin without the DSH CLI, run just the first two commands.

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run web
```

Open the full loopback URL printed by the CLI, including the login parameter. On first launch, continue past the preview notice. You can dismiss the sign-in prompt if it appears. The development server binds to a free port on `127.0.0.1` and keeps its own settings and sessions in `.tmp/dsh-web/`. Ctrl+C stops it. The script leaves your regular DSH profile and other servers alone.

In the Web app, open **Plugins → My plugins → Installed → Plugin starter → Settings** and select **Read configuration**. The result **Connected · Hello from DSH!** confirms that the panel reached the plugin Host through DSH. No API key, model request or session content is involved.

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
3. To rename the plugin, change `name` in [package.json](package.json), [the shared module](src/shared/protocol.ts) and [the bundle patch](cordis.patch.yml). Quote scoped package names in YAML, for example `'@team/dsh-demo'`. The row `id` identifies the target of a configuration override and can differ from the package name. Pick a unique, stable value and use the same `id` in the example overlay.
4. Update the description, icon, both dictionaries and detail documents. Run `check` and `smoke`. If you launched under the old name, remove that installation from the development profile's Plugins page.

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

When adding dependencies, list the **package names** the browser needs to load (such as `@deepseek-ai/dsh-client-locale`) in `dsh.client.inject` in `package.json`. The `inject` export in each entry point lists the **service names** it waits for before starting. Here the Host waits for `connection` and the Client waits for `slots` and `locale`.

Connection removes the example GET route when the plugin stops. If you add timers or subscriptions, register their cleanup functions with `ctx.effect` to prevent duplicate work after a reload.

## Trim the template

- For a **Host-only plugin**, keep the bundle patch, Host and plugin display resources. Remove `dsh.client`, `exports["./client"]`, the `lib/client.js` entry in `files`, the Client source and its build configuration. Adjust the Host's `inject` for the target profile.
- For a **Web UI plugin** with no server logic, keep the bundle patch and a loadable Host entry point. The Host can export just `name` and an empty `apply()`. Remove the `connection` dependency, the example route and the panel's request to that route.

Update the tests, [build checks](scripts/check-build.mjs) and [smoke test](scripts/dsh.mjs) to match the remaining features. Then run `pnpm run check` and `pnpm run smoke`.

## Install into your own profile

The following steps persist changes to your Web profile. Run `pnpm run build`, then choose this package directory in **Plugins → Add plugin** or run the CLI from here. You can substitute `node ../deepseek-harness/apps/cli/lib/bin.js` for `dsh` when using a local build.

```sh
dsh plugin --profile web add .
dsh web --dump-config
dsh web --no-open
```

A directory install links to your checkout. Moving the directory breaks that link. Alternatively, pass the absolute path of the tarball created by `pnpm pack` in place of `.`. To uninstall, run `dsh plugin --profile web remove dsh-plugin-skeleton`. Restart the affected server after replacing an installation or editing the manifest, exports or bundle patch.

The template sets `private: true` by default. Before publishing, choose your own package name, version, license and compatibility range and inspect the packed files. Only the Web profile on the local DSH release above has been verified.

## Troubleshooting

| Symptom | What to check first |
| --- | --- |
| Plugin missing from the list | Run `dsh web --dump-config` with the target server's `DSH_HOME` and look for the row `id`. The development server uses `.tmp/dsh-web/` |
| Host fails to start | Check that the row is enabled, `config` passes validation and the profile provides the services listed in `inject` |
| Host running but panel missing | Check the browser console and the `./client` export. Both the browser factory `id` and the `plugins.bundle.config` slot `key` should match the package name |
| Changes have no effect | Confirm that `pnpm run watch` updated `lib/`. Restart the server after changing the manifest or bundle patch |
| Directory install works but tarball fails | Compare the `pnpm pack` file list with `exports`, then test the tarball with `pnpm run smoke` |
