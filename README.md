# dsh-plugin-skeleton

中文 · [English](README_en.md) · [外部插件加载机制与源码索引](docs/external-plugins.md)

一个可以独立构建、安装和调试的 DeepSeek Harness 外部插件。打开 Web 的**插件 → 已安装插件 → 插件示例**，点击**读取配置**。收到「已连接 · Hello from DSH!」说明浏览器已通过 DSH 请求到 Host 注册的接口。示例不读取会话，不调用模型，无需 API Key。

## 快速开始

本模板只支持 DSH `0.3.0-rc.4`。使用与该版本 CLI 一致的 Node.js `^24.22.3 || >=26.13.1` 和 pnpm `11.28.5`。在本项目根目录运行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run web
```

打开终端输出的完整本机 URL，保留登录参数。首次启动时，在「预览版说明」中点击「继续」，如出现登录提示可关闭。开发实例只监听 `127.0.0.1`，端口由系统分配，配置和会话保留在本项目的 `.tmp/dsh-web/`。按 Ctrl+C 停止。启动脚本不会改动日常使用的 DSH profile，也不会停止其他 Web 实例。

`check` 不需要 Harness 仓库。运行 `web` 和 `smoke` 需要可用的 DSH CLI。脚本依次选择环境变量 `DSH_CLI` 指定的 **JS 入口文件**、同级目录已构建的 `../deepseek-harness/apps/cli/lib/bin.js`、PATH 上的 `dsh`。如果指定了无效的 `DSH_CLI`，脚本会直接报错。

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
3. 换成自己的包名时，同步修改 [package.json](package.json) 的 `name`、[共享标识](src/shared/protocol.ts) 和 [安装补丁](cordis.patch.yml) 的 `name`。为条目选一个唯一、稳定的 `id`，同步修改示例补丁的目标。带作用域的 YAML 包名要加引号，如 `'@team/dsh-demo'`。更新描述、图标、中英文词典和详情文档，再运行 `check` 与 `smoke`。如已用旧包名启动过，可在开发实例的插件页卸载旧包。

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

## 安装到自己的 profile

以下操作会持久修改指定的 Web profile。先运行 `pnpm run build`，再通过**插件 → 添加插件**选择本项目的绝对目录，或在本目录使用 CLI。没有全局 `dsh` 时，可以将命令中的 `dsh` 换成 `node ../deepseek-harness/apps/cli/lib/bin.js`。

```sh
dsh plugin --profile web add .
dsh web --dump-config
dsh web --no-open
```

本地目录会被链接，移动目录会使链接失效。也可以用 `pnpm pack` 生成的 `.tgz` 绝对路径代替 `.`。卸载使用 `dsh plugin --profile web remove dsh-plugin-skeleton`。替换已安装的版本或更改清单、导出、安装补丁后，重启对应实例再验证。

模板默认设置 `private: true`。准备发布时请先确定包名、版本、许可证和兼容范围，检查压缩包内容，再自行决定是否移除发布保护。当前只验证了 Web profile 和上述本地 DSH 版本。详见[开发笔记与排错](docs/external-plugins.md)。
