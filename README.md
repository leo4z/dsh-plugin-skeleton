# dsh-plugin-skeleton

中文 · [English](README_en.md)

`dsh-plugin-skeleton` 是一个用于开发 DeepSeek Harness（DSH）外部插件的 TypeScript 模板。你可以直接修改示例插件来实现自己的功能，并复用模板提供的构建、调试和测试脚本。

通过这个示例，你可以了解如何在 Host 端注册接口，以及如何在 Web 面板中调用该接口来读取和展示插件配置。

## 快速开始

本模板适配 DSH `0.4.0-alpha.1`。请先安装 Node.js `^24.22.3 || >=26.13.1` 和 pnpm `11.28.5`。

**运行 `web` 和 `smoke` 需要 DSH CLI。** 如果从源码构建，请将 `deepseek-harness` 仓库放在与本项目同级的目录下。为确保版本与插件匹配，请在该仓库根目录先切换到 Git 标签 `dsh-v0.4.0-alpha.1`，再依次运行 `pnpm install` 和 `pnpm run build`。构建完成后，启动脚本会自动找到 `../deepseek-harness/apps/cli/lib/bin.js`。

如果已有可用的 DSH CLI，可以跳过源码构建。脚本优先使用环境变量 `DSH_CLI` 指定的 **JavaScript 入口文件**，其次查找上述同级目录，最后尝试运行 `PATH` 中的 `dsh`。如果 `DSH_CLI` 指向无效路径，脚本会直接报错。

在**本项目根目录**运行以下命令。如果只想安装依赖并检查插件，运行前两条即可，无需 DSH CLI。

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run web
```

打开终端输出的完整本机 URL，保留登录参数。首次启动时，在「预览版说明」中点击「继续」，如出现登录提示可关闭。开发实例只监听 `127.0.0.1`，端口由系统分配，配置和会话保留在本项目的 `.tmp/dsh-web/`。按 Ctrl+C 停止。启动脚本不会改动日常使用的 DSH profile，也不会停止其他 Web 实例。

在 Web 界面中打开 **插件 → 我的 → 已安装 → 插件示例 → 设置**，点击 **读取配置**。看到「已连接 · Hello from DSH!」就说明 Web 面板已成功调用 Host 接口。此示例不读取会话，不调用模型，也无需 API Key。

`web` 和 `smoke` 通过[本地启动补丁](scripts/local-web.patch.yml)默认关闭「自动电脑操作」。这样，在 macOS 和 Windows 上从源码启动 DSH 时，就能跳过该功能所需的原生组件编译，缩短启动时间。将 `ui-cua` 的 `config.enabled` 改为 `true` 后重新运行即可开启。该补丁仅用于这两个脚本，不随插件安装。

| 命令 | 用途 |
| --- | --- |
| `pnpm run build` | 用 tsdown 生成 `lib/index.js`、`lib/index.d.ts` 和 `lib/client.js` |
| `pnpm run watch` | 在另一个终端监听源码，重建 Host 与 Client |
| `pnpm run web` | 构建并链接本目录，启动独立的 Web 开发实例 |
| `pnpm run check` | 运行 lint、严格类型检查、Vitest、构建和产物检查 |
| `pnpm run smoke` | 打包并安装到临时 profile，启动真实 DSH，检查浏览器模块和 Host 配置覆盖，退出后清理 |
| `pnpm pack` | 通过 `prepack` 重建并检查产物，生成本地安装包 |

## 第一次修改

1. 在运行 `pnpm run web` 的同时，另开终端运行 `pnpm run watch`。修改 [Host 默认消息](src/host/index.ts) 后点击面板的「刷新」。修改 [中文词典](locale/zh.json) 的 `ui` 后观察面板重新挂载。开发脚本为 Host 添加了只监听 `lib/` 的临时 HMR 配置。
2. 要在不改源码的情况下验证配置，停止开发实例，执行 `pnpm run web --patch docs/example.patch.yml`。点击「读取配置」应看到「来自开发环境的问候」。[示例补丁](docs/example.patch.yml) 根据条目 `id` 覆盖整个 `config`。配置值会发送到浏览器，请勿放入凭据。
3. 换成自己的包名时，同步修改 [package.json](package.json)、[共享标识](src/shared/protocol.ts) 和[安装补丁](cordis.patch.yml) 中的 `name`。带作用域的 YAML 包名要加引号，如 `'@team/dsh-demo'`。条目 `id` 用于定位配置覆盖，可以与包名不同。选一个唯一、稳定的值，并在示例补丁中使用同一 `id`。
4. 更新描述、图标、中英文词典和详情文档，再运行 `check` 与 `smoke`。如已用旧包名启动过，可在开发实例的插件页卸载旧包。

## 代码入口

| 文件 | 作用 |
| --- | --- |
| [cordis.patch.yml](cordis.patch.yml) | 给 profile 追加一条指向包根的 Loader 条目 |
| [src/host/index.ts](src/host/index.ts) | 用 Schemastery 校验非空 `message`，向 Connection 注册只读 GET 路径 |
| [src/shared/protocol.ts](src/shared/protocol.ts) | 定义包名、路径、返回类型和响应校验 |
| [src/client/index.ts](src/client/index.ts) | 注册语言资源，把配置面板挂到以包名为键的 `plugins.bundle.config` 插槽 |
| [src/client/components/StatusPanel.tsx](src/client/components/StatusPanel.tsx) | 显示加载、成功和重试状态，卸载时取消请求 |
| [src/client/styles/statusPanel.css](src/client/styles/statusPanel.css) | 用 `import './styles/statusPanel.css'` 引入，构建时写入 `lib/client.js` 的 `meta().stylesheets`，由 DSH 渲染器加载和清理 |
| [tsdown.config.ts](tsdown.config.ts) | 分别构建 Node ESM 与由 Harness 加载的浏览器工厂 |

添加依赖时，`package.json` 的 `dsh.client.inject` 填浏览器需要加载的**包名**（如 `@deepseek-ai/dsh-client-locale`）。入口导出的 `inject` 填启动前要等待的**服务名**。本例中 Host 等待 `connection`，Client 等待 `slots` 和 `locale`。

本例的 GET 路由由 Connection 在插件停用时自动注销。新增定时器或订阅时，用 `ctx.effect` 注册清理函数，避免重载后重复执行。

## 裁剪模板

- **只做 Host** 时，保留安装补丁、Host 和插件展示资源。移除 `dsh.client`、`exports["./client"]`、`files` 中的 `lib/client.js`、Client 源码和构建配置，按目标 profile 调整 Host 的 `inject`。
- **只做 Web UI** 时，保留安装补丁和可加载的 Host 入口。Host 可只导出 `name` 和空的 `apply()`，移除 `connection` 依赖、示例路由及面板中对应的请求。

裁剪后，同步调整测试、[构建检查](scripts/check-build.mjs)和[冒烟测试](scripts/dsh.mjs)，再运行 `pnpm run check` 和 `pnpm run smoke`。

## 安装到自己的 profile

以下操作会持久修改指定的 Web profile。先运行 `pnpm run build`，再通过**插件 → 添加插件**选择本项目的绝对目录，或在本目录使用 CLI。没有全局 `dsh` 时，可以将命令中的 `dsh` 换成 `node ../deepseek-harness/apps/cli/lib/bin.js`。

```sh
dsh plugin --profile web add .
dsh web --dump-config
dsh web --no-open
```

本地目录会被链接，移动目录会使链接失效。也可以用 `pnpm pack` 生成的 `.tgz` 绝对路径代替 `.`。卸载使用 `dsh plugin --profile web remove dsh-plugin-skeleton`。替换已安装的版本或更改清单、导出、安装补丁后，重启对应实例再验证。

模板默认设置 `private: true`。准备发布时请先确定包名、版本、许可证和兼容范围，检查压缩包内容，再自行决定是否移除发布保护。当前只验证了 Web profile 和上述本地 DSH 版本。

## 常见问题

| 现象 | 优先检查 |
| --- | --- |
| 插件列表里找不到包 | 用目标实例的 `DSH_HOME` 运行 `dsh web --dump-config`，查找条目 `id`。开发实例使用 `.tmp/dsh-web/` |
| Host 未启动 | 检查条目是否启用、`config` 是否通过校验，以及 profile 是否提供 `inject` 声明的服务 |
| Host 已启动，面板未显示 | 查看浏览器控制台，检查 `./client` 导出。浏览器工厂的 `id` 和 `plugins.bundle.config` 的插槽 `key` 都应与包名一致 |
| 改动未生效 | 确认 `pnpm run watch` 已更新 `lib/`。修改清单或安装补丁后需重启实例 |
| 目录安装正常，打包后失败 | 对照 `exports` 检查 `pnpm pack` 的文件清单，再用 `pnpm run smoke` 验证安装包 |
