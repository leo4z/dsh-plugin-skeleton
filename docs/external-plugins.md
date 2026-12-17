# DeepSeek Harness 外部插件开发笔记

本文沿着一个已跑通的例子解释外部包怎样进入 Web profile、怎样拿到服务，以及怎样在停用后释放资源。源码链接按本地三个项目并排放置的目录结构编写。脚手架自身可以单独安装依赖和构建。

| 本地样本 | 版本 | 研究范围 |
| --- | --- | --- |
| [deepseek-harness](../../deepseek-harness/apps/cli/package.json) | `dsh-v0.3.0-rc.3` · `181d6850ad` | CLI、profile、Cordis、Connection、浏览器模块与插槽 |
| [dsh-context](../../dsh-context/package.json) | `0.95.3` · `3d7b9e47` | 已有独立包如何交付 Host、Client、配置和展示资源 |

## 1. 从安装目录到 Loader 条目

**包、bundle 和条目分别解决什么问题？** npm 包提供可解析的文件，bundle 声明要合入哪些补丁，Loader 条目决定启动哪个插件、用哪份配置。一个 bundle 可以插入多个条目，也可以只调整已有条目。这里把包、bundle、Host 入口和 Client 工厂放在同一包内。

1. `dsh plugin --profile web add .` 从调用目录解析相对路径。CLI 初始化或读取目标 profile，再交给 pnpm 和插件管理器处理。管理器检查安装结果，读取 `dsh.bundle.patch` 并协调 profile 的 `dsh.profile.bundles`。只在插件开发目录运行 `pnpm install` 不会选中这个 bundle。见 [CLI 入口](../../deepseek-harness/apps/cli/src/plugin.ts) 和 [anchorPathSpec、bundleManifest、reconcile](../../deepseek-harness/packages/boot/plugin-manager/src/operations.ts)。
2. 启动时依次应用已选 bundle 的补丁、profile 用户补丁、DSH home 补丁及 CLI 覆盖。bundle 名先从 DSH 安装位置查找，再从 profile 查找。为外部包选择独立名称，避免与安装自带的包冲突。见 [profile.ts](../../deepseek-harness/packages/boot/app-boot/src/profile.ts) 和 [CLI 组合逻辑](../../deepseek-harness/apps/cli/src/profile-boot.ts)。
3. 本项目的 [cordis.patch.yml](../cordis.patch.yml) 用顶层数组中的 `insert` 追加一个根条目。`name` 是模块说明符，指向包的 `exports["."]`。`id` 在后续补丁中定位该条目，可与包名不同。改了 `id` 要同步迁移覆盖它的补丁。YAML 里作用域包名要加引号。
4. [示例覆盖](example.patch.yml) 只指定目标 `id` 和 `config`。同名字段会整体替换，所以覆盖嵌套配置时要把需要保留的值一起写出。普通覆盖中的 `name` 用于核对目标，不能给已有条目改名。见 [applyPatches](../../deepseek-harness/vendor/include/src/patch.ts)。

内置包可以利用仓库的 workspace 依赖、统一构建预设和预先编排好的 profile。独立插件只需交付自己的包与补丁，无需修改 Harness 的工作区、Web 清单或内置 bundle。本地开发用目录链接，分发前再装一次 tarball，才能发现 `files` 遗漏或意外依赖相邻仓库等问题。

## 2. 哪个标识填在哪里

| 位置 | 本例 | 解释 |
| --- | --- | --- |
| `package.json.name`、补丁行 `name` | `dsh-plugin-skeleton` | 用包根完成 Host 模块解析和 Web 清单发现 |
| 补丁行 `id` | `dsh-plugin-skeleton` | 用于用户覆盖、开关和诊断，保持稳定 |
| Host 的 `inject` | `connection` | 当前 Host Cordis 树里的服务名 |
| `dsh.client.inject` | `@deepseek-ai/dsh-client-locale` 等 | Web 模块图中的包名，用于依赖到达和组合 |
| `dsh.client.external` | `[]` | 额外的精确运行时模块请求，只有类型导入时无需添加 |
| Client 的 `inject` | `slots`、`locale` | 浏览器 Cordis 树里的服务名 |
| 工厂 `id`、插槽 `key` | npm 包名 | 一个匹配模块表，另一个匹配插件管理器打开的包 |
| `ctx.slots.inject` | `plugins.bundle.config` | 等插槽声明可用，再挂载贡献 |

同一个字符串可以承担多个角色，框架分别处理它们。例如把 `slots` 放进 `dsh.client.inject` 会让模块图寻找一个叫 `slots` 的包。把插件管理器的包名直接放进 Client 的 `inject` 则会等待同名服务。见 [Web 清单解析](../../deepseek-harness/packages/client/modules/src/client/manifest.ts)、[服务等待](../../deepseek-harness/vendor/cordis/src/registry.ts) 和 [Web profile 的提供方](../../deepseek-harness/packages/bundle/web-app/cordis.patch.yml)。

## 3. Host 的生命周期与跨端通信

[Host 入口](../src/host/index.ts) 导出命名成员 `name`、`inject`、`Config`、`apply`。Loader 先处理默认导出，混入无关的默认对象可能遮蔽命名成员。Cordis 建立 fiber，等待依赖、校验配置，然后调用 `apply(ctx, config)`。没有 Connection 的环境中本例会等待服务。若只有部分功能需要它，可把那部分移进 `ctx.inject(['connection'], ...)`，其余功能保留在外层。

- [Loader 的 unwrapExports](../../deepseek-harness/vendor/loader/src/index.ts)、[RegistryService.plugin](../../deepseek-harness/vendor/cordis/src/registry.ts) 和 [Fiber 的校验与清理](../../deepseek-harness/vendor/cordis/src/fiber.ts) 是排查未激活问题的入口。
- `Config` 使用 `@deepseek-ai/schemastery` 定义非空字符串及缺省值。普通配置更新会重新应用插件。若要在运行中保存配置，优先用 `configEditor.edit` 或相应的配置服务，保留其他字段。用户 profile 的补丁由 Harness 管理。见[配置说明](../../deepseek-harness/packages/preset/agent-preset/skills/dsh-doc/references/configuration.md)。
- `ctx.connection.fetch.register` 注册 `GET /api/dsh-plugin-skeleton/status`。当前 [HostConnectionService](../../deepseek-harness/packages/client/connection/src/rpc-host.ts) 把注册绑定到调用方的 `owner.effect`，因此停用或重载会删除旧路由。其他返回 disposer 的普通 API 要明确交给 `ctx.effect` 管理。定时器和订阅同样需要释放。
- [Connection](../../deepseek-harness/packages/client/connection/src/index.ts) 通过 [认证提供方](../../deepseek-harness/packages/client/connection/src/authentication.ts) 验证网络请求。[Host 测试](../tests/host/index.spec.ts) 直接使用进程内的 `browserPeer`，无需模拟 `credentials`。在当前版本，精确 Fetch 路径只交给 owner。客户端使用相对地址 `api/…` 以保留 Web 挂载前缀。只返回公开字段，校验 JSON 的实际内容，面板卸载时中止读取。这个例子只演示读操作。涉及修改应用数据或面向其他调用者的功能时，需要评估权限和已有服务，见[用户操作设计](../../deepseek-harness/packages/preset/agent-preset/skills/dsh-doc/references/user-actions.md)。

## 4. 浏览器怎样加载一个外部包

[ClientModuleRegistry](../../deepseek-harness/packages/client/modules/src/index.ts) 从 Loader 条目解析包清单。`resolveMeta` 只选择 `dsh.client.platform === "web"` 的声明，读取 `exports["./client"]` 的字符串或其 `default` 分支。普通包子路径不会按包根参与这一步。只有源码而缺少已构建的 Client 文件时，Host 无法生成该包的浏览器资源。

浏览器通过启动图和带版本的组合脚本获取资源。脚本执行时只向 `window.__ModuleLoader__.load` 注册 `{ id, factory, meta }`。首次使用时，[ClientModuleSystem.materialize](../../deepseek-harness/packages/client/modules/src/client/system.ts) 交给工厂一个由浏览器模块表提供的 `require`，缓存返回值。直接把 ESM 或裸 CommonJS 文件交给 `./client` 会漏掉这层注册。

[本项目的 tsdown 配置](../tsdown.config.ts) 保持 Host 为 ESM，将 Client 编译成单文件 CJS 后包入工厂。React 和 JSX runtime 由 [ui-react](../../deepseek-harness/packages/client/ui-react/package.json) 提供给 [Web 平台模块表](../../deepseek-harness/packages/client/web/src/platform.ts)。当前模板使用其中一小组模块，其他 DSH 包仅以 `import type` 引入声明。若增加运行时依赖，先核对平台表、动态提供方和 [Harness 的构建预设](../../deepseek-harness/packages/client/tsdown.client.ts)，同步更新检查脚本。图片和异步分块需要相应的加载与分发支持。

在 [Client 入口](../src/client/index.ts) 用 `import './styles/statusPanel.css'` 引入普通样式表。`dsh-client-css` 将 CSS 随 `lib/client.js` 分发，构建时按包内相对路径生成 `meta().stylesheets[path].text()`。[DocumentStyles](../../deepseek-harness/packages/client/ui-renderer/src/client/styles/document-styles.ts) 根据活跃模块加载、更新和移除样式。检查页面时可以通过 `style[data-plugin="dsh-plugin-skeleton"][data-path="src/client/styles/statusPanel.css"]` 定位该样式。样式表按原文嵌入，构建不会解析 CSS 内的 `@import` 或改写 `url()`。

[插件管理器](../../deepseek-harness/packages/client/ui-plugin-manager/src/client/PluginManagerPage.tsx) 在打开 bundle 时以 `pkg.name` 渲染 [plugins.bundle.config](../../deepseek-harness/packages/client/ui-plugin-manager/src/client/slot-contract.ts)。[SlotRegistry.inject](../../deepseek-harness/packages/client/ui-renderer/src/client/registry.ts) 管理插槽声明出现、消失和重新出现时的订阅。注册回调返回 `register` 的清理函数。`LocaleNamespaceMap` 的声明合并和 `PropsLocale` 的类型导入统一使用 [@deepseek-ai/dsh-client-ui-slots/client](../../deepseek-harness/packages/client/ui-slots/src/client/index.ts)，与插件管理器的插槽声明一致。面板使用插槽注入的 `t`，沿用原有 React 树和主题。

语言资源有两个读者。[包元数据读取器](../../deepseek-harness/packages/boot/app-boot/src/package-meta.ts) 在插件未运行时也可从导出的 locale JSON 读取 `meta.title` 与 `meta.description`，插件页通过[详情读取器](../../deepseek-harness/packages/boot/plugin-manager/src/bundle-detail.ts) 使用 `meta.detail`。在运行时，[Client 入口](../src/client/index.ts) 把 `ui` 字典注册到 [LocaleRuntime](../../deepseek-harness/packages/client/locale/src/client/index.ts)。只修改 `meta` 不会改动按钮文字。

## 5. 从 dsh-context 取哪些做法

| 实际实现 | 在模板中的取舍 |
| --- | --- |
| [独立清单](../../dsh-context/package.json) 与[单行安装补丁](../../dsh-context/cordis.patch.yml) | 保留一个包同时提供 Host 与 Client 的结构。模板默认禁止误发布 |
| [Host](../../dsh-context/src/host/index.ts)、[Connection](../../dsh-context/src/host/connection.ts)、[读写通道](../../dsh-context/src/host/postRoute.ts) | 参考通过 Connection 暴露功能的方式，示例只保留一个只读路径。无需投影、会话缓存和后台任务 |
| [配置面板](../../dsh-context/src/client/index.ts) | 复用 bundle 级插槽。示例按需读取配置，不编辑 profile，也不需要会话或 `configForms` |
| [构建配置](../../dsh-context/tsdown.config.ts) | 保留双入口、延迟工厂、共享 React。模板没有复制其 Tailwind、图表资源和兼容旧版的适配逻辑 |
| [版本策略](../../dsh-context/docs/compatibility.md) | 该包支持多条发行线。本项目只针对本地源码选择类型与验证范围 |

## 6. 依赖、版本和排错

当前 [兼容性检查](../../deepseek-harness/packages/boot/app-boot/src/plugin-compatibility.ts) 优先使用 `engines.dsh`，未声明时再看 DSH 包的 peer 约束，计算时包含预发布版本。本模板将 `engines.dsh` 和所有直接依赖的 DSH 包精确锁定到 `0.3.0-rc.3`。开发依赖与该版本使用的 Cordis `4.2.1`、Schemastery `3.20.1` 和 React `19.3.1` 对齐。升级时先核对声明、服务签名、路由和插槽，再对目标 CLI 跑一次 `pnpm run smoke`。

Cordis 和 Schemastery 同时列为 peer 与开发依赖。开发目录需要它们做编译和测试，分发的 Host 保持外部引用。DSH 创建 profile 时关闭自动安装 peer，通过[运行时解析器](../../deepseek-harness/packages/boot/app-boot/src/profile-resolution/resolver.ts) 提供安装中的包。这里用 pnpm 12 安装 tarball 时会提示这两个 peer 缺失，实际 Web 启动与请求均通过。遇到类似提示先核对运行时提供方和激活结果，避免安装第二套 Cordis。

| 现象 | 优先检查 |
| --- | --- |
| 插件列表找不到包 | 用目标实例相同的 `DSH_HOME` 运行 `dsh web --dump-config`。检查 profile、包名、`dsh.bundle.patch`、版本和补丁路径 |
| 组件没有运行 | 检查条目是否启用、Host 的 `inject`、`Config` 和 profile 提供的服务。用 [Host 测试](../tests/host/index.spec.ts) 复现等待、重载和清理 |
| 组件运行，面板缺失 | 检查浏览器控制台、`./client`、工厂 id、服务名及插槽 key。检查 [构建验证](../scripts/check-build.mjs) 能否成功执行工厂 |
| 目录安装成功，发布包失败 | 对比 `pnpm pack` 的文件清单和 `exports`。运行 [smoke](../scripts/dsh.mjs) 验证真实 tarball |
| 改完文件没有变化 | 先检查 watch 是否写入 `lib/`。默认 [base 补丁](../../deepseek-harness/packages/bundle/base/cordis.patch.yml) 的 Host HMR 根目录为空，开发脚本只在隔离实例中给 [Host HMR](../../deepseek-harness/packages/boot/hmr/src/index.ts) 增加监听。[Client HMR](../../deepseek-harness/packages/client/hmr/src/index.ts) 单独观察 Client 构建文件。修改清单或安装补丁后重启 |
| `--dump-config-schema` 退出码为 1 | 在本地 `0.3.0-rc.3` 上，使用全新的 `DSH_HOME` 运行 `dsh web --dump-config-schema`，安装本插件前后均出现相同的 6 条 `unrecognized Loader tree carrier` 错误。排查时先对比未安装插件的默认 Web profile。见 [CLI 对完整性的判断](../../deepseek-harness/apps/cli/src/dump-config-schema.ts) |

如果只做 Host 插件，可移除 `dsh.client`、`./client`、浏览器构建与对应测试，保留 bundle、Host 及展示资源，并按目标 profile 重新选择服务。如果只做 Web UI，仍需可加载的 Host 条目，可以导出空的 `apply`。在两种简化中都要同步修改验证脚本的预期。
