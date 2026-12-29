# AGENTS.md

面向 AI 编码代理（Claude Code / Codex / Cursor 等）与人类协作者的仓库指南。
请先读本文件，再动手修改。

## 项目是什么

`dsh-widgets-plugin` 是一个 **DeepSeek Harness 小组件（widgets）monorepo**：
制作可独立发布、可安装到任意 Harness 实例的插件。浏览器端以 `shell.overlay`
浮动挂件、输入框装饰或「插件」页 tab 呈现。当前五个小组件 + 两个支撑包：

| 小组件 | 包 |
|---|---|
| 余额看板 | `@dsh-plugins/balance` |
| Token 暴击挂件 | `@dsh-plugins/client-ui-token-crit` |
| 会话监控看板 | `@dsh-plugins/client-ui-session-monitor` |
| 卡片容器 | `@dsh-plugins/client-ui-card-container` |
| 彩虹流光 | `@dsh-plugins/client-ui-rainbow-flow` |

支撑包：`@dsh-plugins/client-ui-widget-manager`（小组件管理，「插件」页的「小组件」tab）、
`@dsh-plugins/dsh-widgets-plugin`（可安装 bundle，一层挂载全部插件）。

## 各包主要功能

| 包 | 角色 | 主要功能（插槽 / 关键行为） |
|---|---|---|
| `@dsh-plugins/balance` | **单包单插件**（Host 缝隙 + 厂商 + Web 看板） | Host：`BalanceRuntime` 自注册 `ctx.balance`，应答 `balance/query` / `balance/list` Remote；5 个厂商 Provider + 设置驱动用户绑定 + `/_dsh/balance/settings` Web 路由。客户端：`await ctx.remote.$mount(TYPERT_REMOTE)` 后注册 `shell.overlay` 看板挂件（id `balance`，order 100）+ `widgets.config` 供应商配置面板 |
| `@dsh-plugins/client-ui-token-crit` | 纯 UI（浏览器端） | `shell.overlay` 挂件（id `token-crit`，order 50）+ `widgets.card` token 用量统计卡；数据走标准 `useSessions` 的 `tokenUsage` 投影（无 Host RPC、无轮询） |
| `@dsh-plugins/client-ui-session-monitor` | **双半插件行** | Host：9 条 `/_dsh/session-monitor/*` 路由（`turn/end` 结束原因、执行中工具 `tools`、累计轮次 `rounds`、桌面快照 `buildDesktopSnapshot`（含行级 `archived`、读取时隐去归档会话的 inbox 记录）、共享设置、`/jump` 跳转队列 + `/jump/poll` 长轮询、inbox 通知存储、独立挂件页 HTML）。客户端：`shell.overlay`（order 90）+ `widgets.config`，用 `useSessions` 投影列表（过滤已归档会话，经 `ctx.workspaces` 桥接）+ `running` 边沿检测「完成一轮」提醒 + 点击跳转会话 |
| `@dsh-plugins/client-ui-card-container` | 纯 UI（浏览器端） | `shell.overlay`（id `card-container`，order 20）+ `widgets.config` 配置面板；声明 `widgets.card` 子槽把其他挂件停靠进卡片网格（影子条目隐藏浮窗），**不注册任何内置卡片** |
| `@dsh-plugins/client-ui-rainbow-flow` | 纯 UI（浏览器端） | `conversation.input.left`（`rainbow-flow-glow` 呼吸光晕 order 99 + `rainbow-flow-toggle` 开关 order 100）、`conversation.input.right`（`rainbow-flow-send` 按钮美化 order 150）、`widgets.config` 配置面板；另用 `MutationObserver` 给会话命令卡按类别上色（`toolAccent`） |
| `@dsh-plugins/client-ui-widget-manager` | 插件界面（纯 UI，无设置页） | `plugins.tab`（id `widgets`，order 50，label「小组件」）在官方「插件」页列出小组件、支持添加/关闭与安装指引；同一注册声明 `widgets.config` 子槽，为带配置的挂件提供每行的「配置」弹窗 |
| `@dsh-plugins/dsh-widgets-plugin` | bundle | `cordis.patch.yml` 一次插入 6 个插件行（balance / ui-token-crit / ui-session-monitor / ui-card-container / ui-rainbow-flow / ui-widget-manager） |

> 完整组件登记册（组件明细、插槽注册、构建产物、依赖关系、维护清单）见
> [COMPONENTS.md](COMPONENTS.md)。开发新小组件并接入「小组件」tab（含配置弹窗）见
> [WIDGET-DEVELOPMENT.md](WIDGET-DEVELOPMENT.md)。

## 工作区结构

```
packages/
  dsh-balance/                合并后的余额插件（单插件行）：Host 缝隙（ctx.balance +
                             balance/query、balance/list Remote）+ 厂商 Provider +
                             设置/Web 路由 + 浏览器看板挂件 + 供应商配置面板
  dsh-client-ui-token-crit/   Token 暴击挂件（纯 UI，浏览器端）
  dsh-client-ui-session-monitor/ 会话监控看板（双半：Host 半 turn/end 原因 + 9 条
                             路由；浏览器端 useSessions 投影列表、running 边沿
                             检测「完成一轮」提醒、点击跳转会话）
  dsh-client-ui-card-container/ 卡片容器（纯 UI，浏览器端：声明 widgets.card 子槽、
                             停靠影子条目隐藏浮窗，挂件自己注册紧凑卡片）
  dsh-client-ui-rainbow-flow/ 彩虹流光（纯 UI，浏览器端：conversation.input.left
                             + .right + widgets.config，呼吸光晕随 token 速率）
  dsh-client-ui-widget-manager/ 小组件管理：「插件」页的「小组件」tab（plugins.tab，
                             声明 widgets.config 子槽；无设置页）
desktop/
  dsh-session-desktop/       自建 Tauri 2 会话悬浮窗（可选，不属于官方桌面端，
                             不在 pnpm workspace 内；见「DSH 桌面端（Electron）」）
bundles/
  dsh-widgets-plugin/        可安装 bundle：cordis.patch.yml 插入 6 个插件
scripts/
  build.mjs                   用 esbuild 构建 Host 产物、用 Vite library mode 构建
                             浏览器 client bundle（官方 deepseek-harness 同款工具链）
                             + tsc 重生成 balance 类型面，全部进各包 lib/
  install-profile.mjs         一键把 bundle + 6 个插件包 link: 装进某个 profile
                             （`pnpm install:profile <profile>`；参数写成路径时直接报错，
                             防「装成仓库根」）
.github/workflows/             ci.yml（PR/推送校验）+ publish.yml（v* tag 发布 npm）
```

每个包的 `package.json` 有 `exports`（`./client` 指浏览器 bundle）、`dsh.client`
声明（`inject` + `platform: "web"`）、`files: ["lib"]`、`repository`（指向本仓库 +
`directory` 子路径，发布元数据用）。

## 常用命令

```sh
pnpm install                 # 安装（workspace 依赖用 workspace:*）
pnpm build                   # 构建全部包产物到 lib/（node scripts/build.mjs）
pnpm typecheck               # 类型检查（tsc --noEmit，根 tsconfig.json，CI 也会跑）
pnpm -r pack                 # 打包校验（可加 --dry-run）
pnpm install:profile web     # 一键装进 profile（bundle + 6 个插件包，scripts/install-profile.mjs）
pnpm run publish:all         # pnpm -r publish --no-git-checks
```

pnpm 版本由 root `package.json` 的 `packageManager` 固定（当前 `pnpm@11.7.0`），
`pnpm/action-setup` 会按它装对应版本，无需手工升级。Node 引擎约束见 root `engines`
（`^22.19.0 || >=24.0.0`）。没有测试套件：CI 的校验是「install → typecheck → build →
pack → git diff 干净」。

类型检查要点：esbuild 只转译不查类型（运行时时序/引用顺序问题它拦不住），改
`src/**` 后本地先跑 `pnpm typecheck` 再提交；`keyof` 用在字符串字面量联合上得到
的是 `keyof string` 而不是联合成员（widget-manager 曾踩过这个坑）。

## 关键约定（改代码前必读）

### 1. 语言与文档

- 仓库面向中文用户，根 README 用中文。
- **COMPONENTS.md** 是组件登记册：新增/修改组件必须同步更新其中的总览、插槽注册
  与构建产物表，发布前按该文档第 7 节过一遍维护清单。
- 每个包的 README 是**双语对**：`README.md`（英文）+ `README.zh.md`（中文），头部
  互相链接；双语对必须**内容同步**（改一侧必须同步另一侧）。
- 每个双语对配 `README.i18n.yaml`，记录两侧的 **git blob hash**（一致性凭据）。
  改完 README 后重新计算并更新：
  ```sh
  git hash-object packages/<pkg>/README.md
  git hash-object packages/<pkg>/README.zh.md
  ```

### 2. 作用域与版本

- 所有可发布包用 `@dsh-plugins/*` 作用域（改写自 harness 的 `@deepseek-ai/*`）。
- 包间依赖用 `workspace:*`（**禁止** `link:`——发布时不会改写，会产出坏链接）。
- 所有包带 `"publishConfig": { "access": "public" }`（scoped 包默认 private）。
- 版本号各包保持一致（当前 0.1.0），升级时同步升。

### 3. 构建产物与 git

- `lib/`、`node_modules/`、`.pnpm-store/`、`*.tgz` 都 gitignore，**不提交**。
- 改 `src/**` 后运行 `pnpm build` 让 `lib/` 跟上（CI 会跑 build 并断言 git 干净）。
- 行尾由 `.gitattributes` 规范（文本 LF，ps1 CRLF）。
- **`@dsh-plugins/balance` 的 `lib/types/**`** 由 `pnpm build` 内嵌 tsc 从 src 重生成，
  与源码永远一致。
- **`@dsh-plugins/balance` 的 `lib/typert.*`** 是 typert codegen 产物，`pnpm build`
  不重建；这 4+1 个文件已 `git add -f` 提交进 git。0.1.7 迁移时已按
  `@deepseek-ai/dsh-typert-generator` 的新 codec 形状（`create()` 惰性工厂）机械改写，
  文件头留了 NOTE。**改 Remote 线协议时应改用该生成器重新生成**，而不是继续手工编辑
  （生成器已发布到 npm，接入需要 `tsconfig.host.json` / `tsconfig.client.json` 两个 face
  聚合配置，见「关键现状与坑」）。
- `pnpm build` 末尾做 **exports 完整性校验**：每个 `exports` 目标文件必须存在，
  缺失即构建失败——防「tarball 缺文件但 CI 绿」的静默损坏。

### 4. 新增小组件

按 token-crit 的模板复制最小结构（完整开发指南见 `WIDGET-DEVELOPMENT.md`）：

- `src/index.ts`：Host 空 apply（纯 UI 插件）或 seam 逻辑。
- `src/client/index.ts`：浏览器端 `apply` + `inject`，用 `ctx.slots.inject('shell.overlay', …)`
  注册挂件（`shell.overlay` 槽的类型合并来自 `@deepseek-ai/dsh-client-ui-layout`，
  `ctx.slots` 来自 `@deepseek-ai/dsh-client-ui-renderer`——`dsh-client-runtime` 退役后
  改由它提供）。
- `package.json` 加 `dsh.client`、`exports["./client"]`、`files: ["lib"]`、
  `publishConfig.access: public`。
- 在 `scripts/build.mjs` 的 `CLIENT_PACKAGES` 加一行（Vite library mode 产出
  `lib/client.js`，照抄现有段落）。
- 若随 bundle 分发：加进 `bundles/dsh-widgets-plugin/` 依赖与 `cordis.patch.yml`。
- 若挂件要提供「放入容器」快捷按钮：dock 请求走 `dsh.card-container.dock` 事件即可，
  但**必须**按容器可用性隐藏按钮（容器没装、或在管理页被「关闭」时该请求是静默
  no-op）——把容器包的 `src/client/container-dock.ts` 拷进本包，在 apply 里
  `new CardContainerAvailability(ctx)` 放进注册的 inject `hooks`，组件里用
  `useCardContainer` 取值；`scripts/build.mjs` 断言四份拷贝逐字节一致
  （见 `WIDGET-DEVELOPMENT.md` §2.5）。
- 补双语 README + `README.i18n.yaml`。
- 补插件展示元数据（0.2.1）：`icon.svg` + `locale/en.json` / `locale/zh.json`
  （`{"meta":{"title","description"}}`），并在 `exports` / `files` 中带上。
- 若发布 Host `/_dsh/*` 裸路由：拷一份 `src/route-trust.ts` 并让每个 handler 先过
  `rejectRouteRequest`（公开部署下的认证门禁，见 WIDGET-DEVELOPMENT.md §2.8）。

### 5. 余额插件是单包结构

`@dsh-plugins/balance` 是**一个包、一个插件行**：
- Host 半（`src/index.ts`）`apply()` 依次「构造 `BalanceRuntime`（自注册
  `ctx.balance`）→ 注册厂商 Provider → 按 `Config.bindings`（volatile 字段）注册用户绑定，
  并在 `loader/volatile-update` 时重注册 → 挂 `/_dsh/balance/settings` Web 路由」。
  用户绑定不再是单独的 settings 分区：**插件自己的 `Config` 条目就是设置命名空间**
  （见「0.1.5 → 0.1.7 的 API 迁移」）。
- 浏览器半（`src/client/index.ts`）先 `await ctx.remote.$mount(TYPERT_REMOTE)` 再注册
  看板挂件与 `widgets.config`。`remote:balance` **不进 inject 列表**——cordis 声明式
  inject 沿 fiber 父链解析，`$mount` 的贡献在旁支 fiber，声明会卡死插件；挂载后经
  `ctx.get('remote:balance')` 按 store 直读。
- 已**废弃对 deepseek-harness 的同步**（`sync.mjs` 已删）：余额源码手工维护。
- 包内跨模块一律相对 import；`@dsh-plugins/balance/types` 等子路径保留给外部类型消费者。
- 小组件管理目录（`dsh-client-ui-widget-manager/src/client/widgets.ts`）把余额看板
  `packageName` 标为 `@dsh-plugins/balance`——新增/重命名包时同步更新。

### 6. 包管理（与官方 deepseek-harness 架构对齐）

镜像官方仓库（deepseek-ai/deepseek-harness）的做法：

- root `package.json`：`packageManager` 固定 pnpm 版本（`pnpm@11.7.0`）、
  `engines.node`、`workspaces`（`packages/*` + `bundles/*`，与 `pnpm-workspace.yaml`
  一致）。
- `pnpm-workspace.yaml`：`linkWorkspacePackages: true`、`peerDependencyRules.allowedVersions`
  （typescript `>=5 <7`）、`allowBuilds`（pnpm 10.26+ 同款键，默认拒绝、只放行必要
  构建脚本）、`patchedDependencies` + `patches/`。`minimumReleaseAgeExclude` 由
  `pnpm install` 自动写入（预发布依赖白名单，见「关键现状」）。
- 每个可发布包带 `repository`（`git+https://github.com/zhangsaizz/dsh-widgets-plugin.git`
  + `directory` 子路径）。
- 版本号全仓同步（当前 0.1.0，非 rc 预发布风格）。

## 发布流程

**前置：发布账号必须拥有 `@dsh-plugins` scope**。该 scope 下的 7 个包都还没发布（`npm view`
404），但名字是否已被他人占用无法只读确认——发布前先确认可用：名字空着时，登录同名账号，
或在 npm 建同名 org（公开包免费，把发布账号加进去）；**若已被他人占用就只能换 scope**，那要
同步改 7 个包名、`cordis.patch.yml`、widget-manager 的目录名与全部文档。scope 不属于发布账号
时 `publish` 会 403（npm 的既定行为，本机无凭据未实测）。另外 **7 个包必须一起发**（bundle 的
依赖是精确版本 `0.1.0`，只发 bundle 安装端 404）。

1. 本地 `pnpm build` → `pnpm -r pack`（检查 tarball 内容）。
2. 提交代码，推送并打 tag `v*`（如 `v0.1.0`）。
3. GitHub Actions `publish.yml` 自动 `pnpm -r publish --access public`，
   需仓库配置 `NPM_TOKEN` secret（Automation token，需 publish 权限）。
4. 发布后自检：`npm view @dsh-plugins/dsh-widgets-plugin version`，再
   `dsh plugin --profile <name> add @dsh-plugins/dsh-widgets-plugin`。

## 关键现状与坑

- **官方 API 基线**：`@deepseek-ai/*` 依赖为 `^0.4.0-rc.1`（最新 0.4.0-rc.1；本机访问
  registry.npmjs.org 时 `latest`/`next` 元数据一度滞后仍报 0.3.0-rc.4，以
  registry.npmmirror.com 的 dist-tags 与本机桌面端随包运行时 0.4.0-rc.1 为准；安装用
  `pnpm install --registry=https://registry.npmmirror.com`，pnpm 11.7 不读
  `npm_config_registry`）。root devDeps 的 `dsh-host-webserver` / `dsh-settings` 为精确
  `0.4.0-rc.1`，`@deepseek-ai/schemastery` 为 `^3.21.0`，`@deepseek-ai/cordis` 为 `^4.3.0`，
  `@deepseek-ai/cordis-plugin-loader` 为 `^1.3.0`，`@deepseek-ai/cosmokit` 为 `^1.11.0`，
  `zod` 精确钉 `4.6.6`，客户端 peer 的 `react` 为 `^19.3.1`，root `typescript` 为 `^5.9.3`。
  0.3.0-rc.4 → 0.4.0-rc.1 是 **跨 minor 元组的升级**：仓库 lockfile 的 `@deepseek-ai/*` 包
  86 → 87、白名单 98 → 99 条，框架补丁升到 cordis 4.3.0 线，本仓库必须改三处源码（彩虹流光去掉
  已删除的 `ChatSnapshot.legacy`、余额插件关联服务键改 `remote:balance`/`remote:account`、
  balance 的 `listConfigurableProviders().find()` 回调补显式类型），详见下方迁移小节；
  此前 0.3.0-rc.3 → rc.4 与 rc.2 → rc.3、rc.1 → rc.2 都是同一元组内的依赖基线升级、无源码改动；
  上一轮 0.2.2-rc.5 → 0.3.0-rc.1
  是 **跨 minor 元组的大版本升级**：依赖图 61 增 8 减（新增 `dsh-client-ui-*` 一批与
  `dsh-session-data` / `dsh-session-store` 等会话栈包，移出 `dsh-tool-executor-*` /
  `dsh-tool-office` 等），框架三方包整体进 `4.2.0` / `3.20.0` / `1.10.0` / `1.2.0` 线，
  客户端运行时换成 **React 19**（新增 `@deepseek-ai/dsh-client-ui-react` 行）；更早的
  rc.1 → rc.3 才是同一元组内的 zod 线 4.4.3 → 4.6.6 与新增 `dsh-error` 包）。
  升基线一律按 **`next`** 取：0.2.2 起主包与库包的 `next` 都指向最新 rc（0.2.2-rc.1 时主包
  的 `latest` 也已同步过去，rc.3 与 rc.5 时主包 `latest` 仍停在 rc.1），但历史上库包
  `latest` 长期停在 `0.0.1-rc.1` 一类陈旧版本，所以仍**逐个 `npm view <pkg> dist-tags`
  确认**，不要按 `latest` 拍板。
  **预发布 semver 陷阱**：跨 `major.minor.patch` 元组的升级（如 `^0.2.0-rc.2` **不满足**
  `0.2.1-rc.2`，prerelease 只匹配元组相同的 comparator）必须把所有 specifier 一起改；
  同一元组内（`^0.2.1-rc.3` 满足 `0.2.1-rc.5`）旧 range 技术上仍能解析，但本仓库仍整体升
  specifier，让声明的下限等于**实测过**的基线。运行时的兼容性检查用 `includePrerelease`
  放行，旧 range 会**静默通过**检查，但 pnpm 会按旧 range 再拉一份 harness 包（重复实例）。
  改依赖时注意：pnpm 11.7 的 `autoInstallPeers` 对预发布 peer 会推导出非预发布
  范围 `>=0.2.1 <0.3.0-0`，导致 `ERR_PNPM_NO_MATCHING_VERSION`（如 `dsh-sandbox`）。
  **修复不是加 overrides**，而是让 `pnpm install` 把 fresh rc 版本自动写回
  `pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude`（0.2.0 → 0.2.1 升级后该列表已整体
  改成 `0.2.1-rc.2`；删掉了新依赖图里已不存在的 4 个包 `dsh-host-apiproxy` /
  `dsh-invariants` / `dsh-agent-presets` / `dsh-code-runtime`，并由 `pnpm install` 追加
  新进图的 8 个包：`cordis@4.0.5` / `cordis-plugin-loader@1.0.6` /
  `cordis-plugin-group@1.0.5` / `cordis-plugin-include@1.0.10` / `cosmokit@1.8.6` /
  `schemastery@3.18.5` / `dsh-api-workspace-controller` / `dsh-working-directory`；
  0.2.1-rc.2 → rc.3 与 rc.3 → rc.5 都是同一元组内的升级，依赖图包集合不变，87 条列表
  整体改成 `0.2.1-rc.5`，`pnpm install` 没有再追加/删除条目；**0.2.1-rc.5 → 0.2.2-rc.1 是
  跨元组升级（0.2.1 → 0.2.2，prerelease comparator 不跨元组匹配）**，7 个包的 specifier
  必须一起改；依赖图有 **2 换 2**（新增 `dsh-fs-patch` / `dsh-official-bundles`，移出
  `dsh-ptc-runtime` / `dsh-sandbox-policy`），87 条白名单按新图换掉 2 条、补 2 条后仍为
  87 条并整体改 `0.2.2-rc.1`，6 条第三方白名单改
  `cordis@4.1.0` / `cosmokit@1.9.0` / `schemastery@3.19.0` / `cordis-plugin-loader@1.1.0` /
  `cordis-plugin-include@1.1.0` / `cordis-plugin-group@1.1.0`）。
  **升版只改 specifier 会留下「半新」依赖图**：`pnpm install` 会复用 lockfile 里仍满足
  新范围的旧解析，于是直接依赖跳到新 rc、而 `autoInstallPeers` 补进来的传递依赖
  （`dsh-agent` / `dsh-tools` / `dsh-fs` / `dsh-scope` …）留在旧 rc，新 rc 那批 peer 的要求
  就全部落空（`pnpm peers check` 会列一长串 unmet peer）。修法是删掉
  `pnpm-lock.yaml` 与 `node_modules/` 重新解析一次（store 已预热时只要十几秒），之后
  `pnpm peers check` 应是 `No peer dependency issues found`。
  **zod 要被钉住**：harness 的 `dsh-session-projection` 精确依赖 `zod@4.6.6`（rc.1 时是
  `4.4.3`；npm 上 zod `latest` 已是 4.6.7），而 `zod: ^4.6.6` 在 fresh resolve 后可能拿到
  更高版本——`ProjectionDefinition` 的 `ZodType` 跨版本不匹配会让 `turn-end-projection.ts`
  报 TS2322/TS2589，并让 tsc 堆涨到 4GB 以上 OOM。两个用 zod 的包精确写 `"zod": "4.6.6"`
  即可（见「0.2.0 → 0.2.1 的 API 迁移」）。
- **`dsh-client-runtime` 已退役**：`@deepseek-ai/dsh-client-runtime` 最后发布的版本是
  `0.1.1-rc.2`，`0.1.5-rc.1` 起不再存在、也不再是浏览器模块；它原来的能力面已拆分——
  `ctx.slots`（SlotRegistry）的 Context 合并改由 `@deepseek-ai/dsh-client-ui-renderer`
  提供，`defineStore` / `createSnapshotStore` 等 store API 在
  `@deepseek-ai/dsh-client-store`，`ISessions` / `SessionListState` / `SessionSummary`
  在 `@deepseek-ai/dsh-api-session-controller/client`，`SessionId` 在
  `@deepseek-ai/dsh-session/types`，客户端 `ClientContext` 直接用
  `@deepseek-ai/cordis` 的 `Context`（`import type { Context as ClientContext }`）。
  客户端 `dsh.client.inject` 列表因此不再出现 `dsh-client-runtime`，改为引用上述承接
  包（消费会话数据的包另注入 `dsh-client-ui-session` / `dsh-api-session-controller`，
  彩虹流光另注入 `dsh-client-ui-chat`）。
- **0.1.5 → 0.1.7 的 API 迁移**（本仓库已完成的改造，改这些面时按新写法）：
  - **设置模型换了主人**。0.1.5 的 `ctx.settings` 是 `SettingsProvider`，插件用
    `settings.register(ns, schema)` 注册自己的分区；0.1.7 换成 `SettingsForms`，**每个
    settings 命名空间就是一条 profile 插件条目的 `Config`**，`register` 被删除。写法：
    Config 里把可编辑字段标 `.volatile()`（整段可编辑就 `.default({}).volatile()`，因为
    volatile 字段解析成 `Volatile` 引用、`.get()` 才拿值），配置面用
    `settings.describe()` / `update()` / `replace()` / `mutate()` 读写，Loader 把提交**原地**
    写进运行中的 fiber（不重挂载）并发出 `loader/volatile-update`，插件在 `ctx.on('loader/volatile-update', …)`
    里重读 `.get()` 重做注册（`dsh-llm-deepseek` 同款写法）。**命名空间是 profile 条目
    的「原始 id」`entry.options.id`，不是被父级前缀化的 `Entry.id`**（本仓库 bundle 挂载
    后 `Entry.id` 是 `@dsh-plugins/dsh-widgets-plugin/balance`，而命名空间仍是 `balance`）。
    写 volatile 分区要用 `update`（merge）而不是 `replace`（后者会把别的 volatile 字段
    重置回 base）。另：`Config` 的推导类型在声明生成时会指向 cosmokit 内部（TS2742），
    所以各包**手写 `Config` 接口**（`import type { Volatile } from '@deepseek-ai/cordis'`）
    并把 `@deepseek-ai/cosmokit` 声明成依赖，让 tsc 能用具名引用。
  - **会话「当前选中」不再是 `SessionListState.current`**：选择权离开 Controller，改为读
    列表行的 `mainView` 引用计数——
    `Object.values(state.byId).find((row) => (row.retainedBy.mainView ?? 0) > 0)?.id`
    （各包本地 `session-selection.ts` 的 `currentSessionId()`；语义同 harness 自己的
    DocumentTitle / workspace `mainSessionId`）。
  - **跳转会话 `ctx.sessions.open(id)` 已删除**，改为 Workspace UI 服务的
    `ctx.uiWorkspace.openSession(target)`（`@deepseek-ai/dsh-client-ui-workspace/client`，
    需进 peer 依赖与 `dsh.client.inject`）。
  - **每会话后台任务 `SessionListState.jobsBySession` 已删除**，改为 `ctx.jobs`
    （`@deepseek-ai/dsh-api-job-controller/client`）：`ctx.jobs.state` 是只含「有观察者」
    会话的 roster 可观察源，`ctx.jobs.watchRows(id)` 按会话引用计数开一条 `job.list`
    流（返回释放函数）。本仓库在 `session-monitor/src/client/jobs-bridge.ts` 里封装成
    `useWatchedJobRows(select)` + 纯策略 `jobWatchTargets()`：**只观察 running、已持有
    在跑任务、以及当前会话**——0.1.5 的全局镜像是 O(1)，而 0.1.7 每个会话一条流，全列表
    观察会为每个会话常驻一条流。用 `ctx.inject(['jobs'], …)` 安装（`dsh.client.inject`
    只排预取、不保证 apply 顺序）。
  - **`useSessionPendingInteraction` 已删除**，统一为 `useSessionStatus`：一张
    `Map<SessionId, { running, pendingInteraction, completionUnread }>`。等待用户的提醒
    从 `status.pendingInteraction?.kind` 取（`session-monitor` 两处已改）。
  - **primitives 图标改名**：`IconXxxOutline14/16`、`IconSparkle16` → 统一
    `IconXxxOutlineRegular` / `IconSparkleRegular`（旧后缀只是默认尺寸，新版把尺寸交给
    `size` prop、`Regular`/`Medium` 是描边粗细）。
  - **typert 线协议 codec 改形状**：0.1.5 生成物是 `{ mode:'strict', typeSymbol, schema }`，
    0.1.7 要求 `{ mode:'strict', typeSymbol, create: () => <zod schema> }`（惰性工厂），
    `dsh-typert-registry` 会以 `strict codec has no create() factory` 直接拒绝旧形状。
    `packages/dsh-balance/lib/typert.host.js` / `typert.remote-client.js` 已按
    `@deepseek-ai/dsh-typert-generator@0.1.7-rc.2` 的输出形状机械改写（文件头有 NOTE），
    **改 Remote 线协议时应改用该生成器重生成**（它已在 npm 上发布，接入需要
    `tsconfig.host.json` / `tsconfig.client.json` 两个 face 聚合配置）。
  - 0.1.7 的种子模块表与 0.1.5 相同（仍是 `react` / `react/jsx-runtime` / `react-dom` /
    `react-dom/client` / `@deepseek-ai/cordis` / `dsh-client-store` /
    `dsh-client-ui-slots` / `dsh-client-ui-primitives` / `dsh-client-ui-dockkit`）；
    6 个客户端 bundle 的 `require()` 实测仍全部落在这张表内，ModuleLoader 的
    `window.__ModuleLoader__.load({ id, factory })` 装载契约也未变。
- **0.1.7 → 0.2.0 的 API 迁移**（本仓库已完成的改造，历史基线）：
  逐包 `git diff dsh-v0.1.7-rc.2 dsh-v0.2.0-rc.2` 核对后的结论是「**Host 侧与线协议零改动**」，
  迁移主要落在依赖 specifier 与少量**客户端 DOM/插槽行为**上。
  - **Host / wire 面逐字节未变**，无需改代码：`dsh-settings`（`SettingsForms` 的
    `describe` / `update` / `replace` / `mutate` / `configure`、命名空间 = `entry.options.id`）、
    `cordis-plugin-loader`（`loader/volatile-update` 的 payload 仍是「变更路径数组」）、
    `dsh-host-webserver`（仍是 `ctx.webServer.register({kind:'exact',path,handler})`，
    handler 自持响应生命周期，无导出 helper）、`dsh-credentials`（`credentialRef`）、
    `dsh-invariants`（`InvariantInstaller`；0.2.1 已整体移除，见下）、`dsh-session-projection`
    （`ProjectionDefinition` + `stateVersion` 必填）、
    `dsh-typert-protocol` / `-registry` / `-generator`（strict codec 仍要求
    `create: () => schema` 惰性工厂，**生成器输出形状未变**，所以
    `packages/dsh-balance/lib/typert.*` 无需重生成）。
  - **客户端壳的种子模块表未变**（0.2.0 的 `staticModules` 与 0.1.7 同一张表），
    `window.__ModuleLoader__.load({ id, factory })` 装载契约与
    `plugins/??<pkg>/client.js&rev=…` 聚合形式也未变；6 个 bundle 的外部 `require()`
    仍只有 `react` / `react/jsx-runtime` / `dsh-client-store` /
    `dsh-client-ui-slots` / `dsh-client-ui-primitives`。
  - **变了、且与本仓库相关的客户端面**（改这些面时按 0.2.0 写法）：
    - `TextShimmer` 重写：props 由 `{children: string; active: boolean}` 变为
      `{children: ReactNode; active?: boolean}`，根属性由 `data-text-shimmer` 改为
      `data-shimmer`，且 `active` 时会额外渲染一棵 `aria-hidden`/`inert` 的**装饰副本**
      （其文本节点带 `data-shimmer-text`）。彩虹流光的上色/扫字 CSS 因此按
      `[class*='_title'|'_summary'|'_leading'|'_fileLink']` 后缀选择、并用
      `background-repeat: repeat` 抵消壳自己的 `no-repeat`（见 `ToolAccent.css` 注释）。
    - 命令卡/工具行/思考行的 DOM 结构微调：`DisclosureRow` 不再接受
      `rowClassName` / `chevronClassName`（行/箭头类名收进组件内部），标题与内容被包进同一个
      `TextShimmer`；`TurnProcessNodeView` 的时长改为「标签 + `_durationNumber` 片段」。
      折叠父行仍是 `[data-chat-group-key]` 座位与 `[data-turn-process]` 整轮控制行。
    - 工作详情模式默认值由 `standard` 变成 **`detailed`**（`DEFAULT_TRANSCRIPT_VIEW_MODE`），
      web 端默认只折叠**已结束**的轮次；`compact`/`standard` 仍需展开分组才看到命令行。
    - `ui-workspace` 的 `forkSession` 返回 `Promise<SessionId>`，且行标题
      `displayTitle` 语义改为「持久标题，没有则为空」（不再回退 basename / session id）。
      本仓库的会话列表用的是 `SessionSummary.displayTitle`（Controller 侧**仍有**回退），
      所以 `|| row.id` 的写法继续有效。
    - `ui-chat` 的 locale key 有删除/改名（`duration.seconds|minutes|hours` →
      `duration.secondUnit|minuteUnit|hourUnit`、`message.turnProcess.deepDivingFor` →
      `chat.deepDivingFor`）；本仓库只用自建 NS（`balance`/`session-monitor`/
      `rainbow-flow`/`card-container`），不受影响。
    - `ui-plugin-manager` 的 `plugins.row.config` 契约与 `PluginConfigViewProps`
      逐字节未变（余额的「配置」入口照旧）；新增的只是 `refreshStatus` 等**管理器内部**
      状态字段与一个 `shell.overlay` 常驻提示位。
    - agent-loop 在失败步骤上现在会补发 `tool/result`（`TOOL_NOT_STARTED` /
      `TOOL_OUTCOME_UNKNOWN`）；会话监控的 `openTools` 折叠按 `callId` 关闭，
      `turn-end-projection` 是纯 fold（非 `turn/end` 事件原样返回），都已兼容。
      **坑：`tool/result` 的事件数据里没有 `callId`**——它带的是结果消息
      （`data.message`，call id 在 `data.message.source.callId`，镜像成
      `toolCallId`）。按 `data.callId` 取会一条都匹配不上（2026-10-09 回放本机
      155 个会话：27692 条 tool/result 0 命中），
      于是「正在执行 X」在工具返回后一直挂着、`ask_user_question`/`exit_plan_mode`
      的 inbox 记录也要等到回合结束才消解；会话监控的 `closedCallId()` 现在优先读
      结果消息（`turn/end` 分支也改成先清 in-flight、再读原因字段，清理不会被
      事件字段读取的抛错跳过）。另：`/status` 与 `/sessions` 每次读取都用 `ctx.agents`
      自愈一次——in-flight 记录只有 `tool/result` 与 `turn/end` 两个退场边，`turn/end`
      落地失败时该会话已回到 idle，记录会被当场剔除，异常结束的回合不会留下永远
      挂着的「正在执行 X」与未决 question 记录。
  - **实测验收（0.2.0-rc.2，隔离 `DSH_HOME` + 自建 profile）**：6 行全部激活，
    浏览器控制台零 error / 零 uncaught；overlay 里能查到
    `[data-widget-id="balance" | "token-crit" | "session-monitor"]`，`<html>` 上有
    彩虹流光的 `data-rf-sweep="on"`；`/_dsh/balance/settings`、
    `/_dsh/session-monitor/{status,sessions,settings,notifications,widget}` 全部 200；
    经 `/_dsh/balance/settings` POST 写 volatile `bindings` 后 revision 0→1、
    凭据被脱敏、`--dump-config` 里能看到已提交进运行 fiber 的值，陈旧 revision 被
    正确拒为 `SETTINGS_CONFLICT`。
- **0.2.0 → 0.2.1 的 API 迁移**（本仓库已完成的改造，历史基线）：
  逐包 `git diff dsh-v0.2.0-rc.2 dsh-v0.2.1-rc.2` 核对后的结论是「**Host 侧、线协议与
  本仓库消费的客户端 API 零改动**」；迁移落在依赖 specifier、`dsh-invariants` 移除、
  一个 chat-flow DOM 包裹层与 bundle 兼容性声明上。
  - **`@deepseek-ai/dsh-invariants` 被整体删除**（每个包的 `./invariant` 子路径也一起
    删了；npm 上 `next` 仍停在 0.2.0-rc.2，所以「还能从 npm 装」不等于「还能用」）。
    本仓库因此删除了 `packages/dsh-balance/src/invariant.ts`（本来就是空 installer）、
    `./invariant` export、对应 peer 与 build 里的残留清理；bundle 从未挂载该伴侣，
    `cordis.patch.yml` 无需改。上游升级指南：
    `docs/upgrade-guide/v0.2.0-rc.2/remove-runtime-invariants`。
  - **预发布 specifier 必须整体升级**：`^0.2.0-rc.2` 不满足 `0.2.1-rc.2`（见上一节的
    semver 陷阱），所以 6 个包的 peer/deps 与 root devDeps 一起改成 `^0.2.1-rc.2` /
    精确 `0.2.1-rc.2`，并删 lockfile 重解析。
  - **zod 会被解析成两份**：harness 的 `dsh-session-projection` 精确依赖 `zod@4.4.3`，
    而我们的 `zod: ^4.4.3` fresh resolve 后是 4.6.7；`ProjectionDefinition` 的
    `ZodType` 于是跨版本不匹配（`packages/dsh-client-ui-session-monitor/src/`
    `turn-end-projection.ts` 报 TS2322/TS2589，且让 tsc 堆涨过 4GB OOM）。
    修法：两个用 zod 的包精确写 `"zod": "4.4.3"` 与 harness 对齐，dedupe 后 typecheck
    用默认堆即可通过。生成器产出的 codec 也按这份 4.4.3 内联进 client bundle。
  - **bundle 新增 `engines.dsh` 兼容性声明**：0.2.1 起安装与 profile 启动先读包自己的
    `engines.dsh`（存在时**只由它决定**、peer 被忽略），没有才回退 peer 检查。
    `bundles/dsh-widgets-plugin/package.json` 因此声明
    `"engines": { "dsh": ">=0.2.1-rc.2 <0.3.0" }`；`engines.dsh` 里不能写 `workspace:`，
    且范围要覆盖该包支持的全部 DSH 版本（peer 不会再放宽/收窄它）。各插件包仍用
    peerDependencies 表达兼容性（profile 里 row 级准入读的也是它们）。
  - **聊天流的 DOM 多了一层 slot 锚点**：0.2.1 把 `conversation.chat.flow` 渲染进
    `renderSlot`，行被包进 `<div data-slot="conversation.chat.flow"
    style="display:contents">`（位于 `.column[data-chat-flow]` 与行之间）。彩虹流光的
    `toolAccent.ts` 找「后续 flow item」的层级选择器因此改成
    `'[data-chat-flow], [data-slot="conversation.chat.flow"]'`——不改的话正文回复再也
    退休不了「最新行动」扫字（`data-rf-latest` / `data-rf-latest-fold` 永远挂着）。
  - **折叠动画有了 `data-chat-motion="collapse"` 过渡态**：新增 Host 设置
    `collapseTiming: 'next-input'` 时，行先标记该属性、约 160ms 后才 `hidden`；
    彩虹流光的 `isVisible()` 把 `[data-chat-motion="collapse"]` 也算作隐藏，避免给正在
    折叠的行打标。默认 `'completion'` 下行为不变。
  - **种子模块表只增不减**：0.2.1 在原表上加了 `zod` 与 `@tanstack/react-virtual`；
    6 个 bundle 的外部 `require()` 仍落在旧集合内，**无需** `dsh.client.external`。
    zod 继续按 `scripts/build.mjs` 内联（旧壳的模块表没有 zod，内联让 bundle 跨壳可用）。
  - **`ui-session` / `ui-workspace` 现在硬注入新的 `remoteAccess` 客户端服务**（由
    `dsh-base` 的 `@deepseek-ai/dsh-api-remote-access` 提供）。0.2.1 壳自带；若看到
    `pending (waiting for service: remoteAccess)`，先确认壳版本而不是改插件。
  - **其余消费面逐字节未变**：`useSessions` / `useSessionStatus` / `SessionListState` /
    `TokenUsageProjection` / `ctx.jobs` / `ctx.uiWorkspace.openSession` /
    `WorkspaceSource` 归档集 / `conversation.input.left|right` 槽与 props /
    `widgets.config` / `shell.overlay` / `PluginConfigViewProps` +
    `plugins.row.config` / `webServer.register` / `SettingsForms` / `credentialRef` /
    `ProjectionDefinition` / `turn/end`·`tool/call`·`tool/result` payload / HMR 帧 /
    ModuleLoader 契约；`lib/typert.*` 手写 codec 仍被 0.2.1 registry 接受（strict codec
    仍要求 `create()` 惰性工厂），**无需重生成**——0.2.1 生成器的输出形状变化是增量的
    （`createTypertRemoteInfo`、`codec`+`strictCodec`、`jsonSchema`），只在改线协议时
    才接生成器。
  - **CLI 行为变化（升级/预检脚本用）**：`dsh plugin` 只在被转发的 pnpm 参数**之前**
    读 `--profile`（`dsh plugin add … --profile x` 会报缺参数）；`--from-default-profile`
    现在**替换**已存在的目标 profile（旧内容会丢）；把 profile 里已安装的包重指到别处
    需要先 `remove` 再 `install`。见 `docs/upgrade-guide/v0.2.1-alpha.*`。
  - **实测验收（0.2.1-rc.2，隔离 `DSH_HOME` + `--from-default-profile web` 自建 profile，
    用桌面端随包运行时启动的 `dsh web`）**：`--dump-config` 里 6 条 `@dsh-plugins/*` 行
    齐全，启动日志无激活错误；浏览器控制台零 error / 零 uncaught；
    `[data-widget-id]` 查到 token-crit / session-monitor / balance（card-container 无该
    属性，按标题定位，其托盘列出全部 12 个可停靠组件）；`style[data-plugin]` 含 6 个
    `@dsh-plugins/*`；`<html>` 上 `data-rf-sweep="on"`；token-crit 显示 3,094,526 词元
    （与会话统计的 3.1M tok 一致）；`/_dsh/balance/settings`、
    `/_dsh/session-monitor/{status,sessions,settings,notifications}` 全 200；
    六个 `plugins/??@dsh-plugins/*/client.js&rev=…` 全 200；
    打开一个含 114 条工具/思考行（68 个 tool-call）的会话后：`data-rf-tool-cat` 114、
    `data-rf-group-cat` 6、`data-rf-turn-cat` 1，而 **`data-rf-latest` /
    `data-rf-latest-fold` 均为 0**（正文回复落地后扫字正确退休，即 chat-flow 锚点修复
    生效）；「插件」页的「小组件」tab 列出 5 个挂件与 4 个「配置」入口。
- **0.2.1-rc.2 → 0.2.1-rc.3 的 API 迁移**（本仓库已完成的改造，历史基线）：
  逐包下载 npm tarball（30 个 `@deepseek-ai/*` × rc.2/rc.3）逐文件比对的结论是
  「**Host 侧、线协议与本仓库消费的客户端 API 零改动**」，迁移只落在依赖 specifier 与
  bundle `engines.dsh` 下限；`pnpm typecheck` / `pnpm build` 在 rc.3 下直接通过。
  - **依赖整体升 rc.3**：7 个包的 peer/deps 改 `^0.2.1-rc.3`（root devDeps 与 balance 的
    `dsh-settings` 精确 `0.2.1-rc.3`），bundle `engines.dsh` 改
    `>=0.2.1-rc.3 <0.3.0`（代码仍兼容 rc.2，但 6 个插件的 peer 已隐含 rc.3 下限，声明与
    之一致）；`pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude` 87 条整体改 rc.3，
    依赖图包集合未变。删 `pnpm-lock.yaml` + `node_modules/` 重解析后
    `pnpm peers check` = `No peer dependency issues found`。`cordis` `^4.0.5` /
    `cosmokit` `^1.8.6` / `schemastery` `^3.18.5` / `zod` `4.4.3` 不变（rc.3 的 peer 范围
    与精确依赖逐项相同）。
  - **Host / wire 面逐字节未变**：`dsh-host-webserver`、`dsh-settings`（`describe` /
    `update` / `replace` / `mutate`）、`dsh-credentials`、`dsh-session-projection`、
    `dsh-session` 事件 payload、`dsh-session-persistence`、`dsh-jobs`、
    `dsh-typert-protocol` / `-registry` / `-generator`（strict codec 仍要求 `create()`
    惰性工厂，**`lib/typert.*` 无需重生成**）、`dsh-api-job-controller`、
    `dsh-api-workspace-controller`、`dsh-api-remote-access`（`ctx.remote.$mount`）、
    `dsh-token-meter`、账号余额的 `remote.account.getBalance`。
  - **客户端消费面逐字节未变**：`ui-layout`（`shell.overlay` / `shell.bottom`）、
    `ui-chat`（`data-chat-flow` / `data-chat-motion` / `TextShimmer` DOM）、`ui-session`
    （`useSessions` / `useSessionStatus`）、`ui-slots`、`ui-renderer`、`client-store`、
    `client-locale`、`ui-dockkit`、`ui-plugin-manager`（`plugins.tab` /
    `plugins.row.config` / `PluginConfigViewProps`）；`conversation.input.left|right`
    槽声明与 props 未变。
  - **种子模块表未变**：`@deepseek-ai/dsh-client-web/lib/index.js` 两版 SHA256 相同
    （`6C7C849F…B24FD0ABF`），表内容仍是 `react` ×4 / `cordis` / `client-store` /
    `ui-slots` / `ui-primitives` / `ui-dockkit` / `zod` / `@tanstack/react-virtual`；
    6 个 bundle 的外部 `require()` 全在表内，无需 `dsh.client.external`。
  - **框架侧的纯增量/无关变更**（读到即按 rc.3 写法，本仓库未消费）：`ui-workspace` 的
    `connectWorkspace` / `startSession` 空白会话复用与 `whenDraftExists`、`connectBlank`
    的 preset 过滤（我们只用 `ctx.uiWorkspace.openSession`，其实现两版逐字节相同）；
    `ui-conversation` 新增 `conversation.session.header.views.actions` 槽、
    `entryPins`/`entryActions`/`setPinned` 头部契约与 `[data-conversation-tabs]` 外层
    DOM；`ui-plugin-manager` 新增 `pluginNavigation.openList()`；`ui-primitives` 的
    `Menu` / `Tooltip` 放置算法重写、新增 `IconAppsAddOutline*`（仓库用到的
    `Icon*OutlineRegular` 全在）；官方新增 `dsh-client-ui-entry-customization` 插件行
    （只注册 3 个新的列表槽动作，不碰本仓库使用的槽）；`api-remotes` 客户端仅产品分析
    事件 schema 变化。
  - **实测验收（0.2.1-rc.3）**：见「DSH 桌面端（Electron）」§实测验收第 6 条（隔离
    `DSH_HOME` + `--from-default-profile web` 自建 profile，桌面端随包 CLI
    `dsh --version` = 0.2.1-rc.3，Playwright 真实 Chromium）。
- **0.2.1-rc.3 → 0.2.1-rc.5 的 API 迁移**（本仓库已完成的改造，历史基线）：
  逐包下载 npm tarball 比对（81 个 `@deepseek-ai/*` × rc.3/rc.5 = 162 个 tarball：76 个依赖
  图包 + `dsh-client-web` + `dsh` 主包 + 3 个点名补比的包 `dsh-jobs` / `dsh-typert-generator` /
  `dsh-api-remote-access`；1596 个文件逐字节相同、93 个有变化，其中 81 个是各包
  `package.json` 的版本号）的结论是「**Host 侧、线协议、种子模块表与本仓库消费的客户端
  API 零改动**」：**79/81 个包的 `lib/` 逐字节相同**；**有代码变化的官方包只有 2 个客户端
  包**（`ui-chat` / `ui-conversation`，见下），本仓库均未消费，**无需改代码**；rc.5 tarball
  里没有 CHANGELOG / upgrade-guide，迁移结论只能靠逐包 diff（本次原始证据在
  `.agents/upgrade-rc5/`，gitignored，方法可复现）。`pnpm typecheck` / `pnpm build` 在
  rc.5 下直接通过（exports 完整性、4 份 overlay-inset / 2 份 route-trust 等同步断言全过）。
  - **依赖整体升 rc.5**：7 个包的 peer/deps 改 `^0.2.1-rc.5`（root devDeps 与 balance 的
    `dsh-settings` 精确 `0.2.1-rc.5`），bundle `engines.dsh` 改
    `>=0.2.1-rc.5 <0.3.0`；`pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude` 87 条整体
    改 rc.5，依赖图包集合不变（76 个 rc.5 包 + 11 条历史遗留条目）。删 `pnpm-lock.yaml` +
    `node_modules/` 重解析后 `pnpm peers check` = `No peer dependency issues found`，
    `zod` 仍 dedupe 到 `4.4.3`。`cordis` `^4.0.5` / `cosmokit` `^1.8.6` /
    `schemastery` `^3.18.5` / `cordis-plugin-loader` `^1.0.6` 不变（rc.5 的 peer 范围
    与精确依赖逐项相同）。rc.3 之后官方还发过 rc.4（2026-10-26），本仓库未采用，直接
    从 rc.3 跳到 `next` 指向的 rc.5。
  - **Host / wire 面逐字节未变**：`dsh-host-webserver`、`dsh-settings`（`describe` /
    `update` / `replace` / `mutate`）、`dsh-credentials`、`dsh-session-projection`、
    `dsh-session` 事件 payload、`dsh-session-persistence`、`dsh-jobs`、`dsh-home-paths`、
    `dsh-package-manifest`（`engines.dsh` 的安装/启动校验逻辑）、`dsh-typert-protocol` /
    `-registry` / `-generator`（strict codec 仍要求 `create()` 惰性工厂，
    **`lib/typert.*` 无需重生成**）、`dsh-api-remotes` / `dsh-api-session-controller` /
    `dsh-api-job-controller` / `dsh-api-workspace-controller`、`dsh-token-meter`、
    账号余额的 `remote.account.getBalance`。
  - **客户端其余消费面逐字节未变**：`ui-layout`（`shell.overlay` / `shell.bottom`）、
    `ui-session`（`useSessions` / `useSessionStatus` / `formatStatus`）、`ui-slots`、
    `ui-renderer`、`client-store`、`client-locale`、`ui-dockkit`、`ui-plugin-manager`
    （`plugins.tab` / `plugins.row.config` / `PluginConfigViewProps`）、
    `conversation.input.left|right` 槽声明与 props；6 个 bundle 的外部 `require()` 仍是
    `react` / `react/jsx-runtime` / `dsh-client-store` / `dsh-client-ui-slots` /
    `dsh-client-ui-primitives`。
  - **种子模块表未变**：`@deepseek-ai/dsh-client-web/lib/index.js` 两版 SHA256 同为
    `6C7C849F…B24FD0ABF`（与 rc.2/rc.3 同一张表），无需 `dsh.client.external`。
  - **rc.5 有代码变化的两个客户端包（本仓库未消费，读到即按 rc.5 写法）**：
    - `ui-chat` 新增**思考签名剥离**：新模块 `reasoningText()` 把模型推理里
      `<signature>…</signature>` 包裹的前缀剥掉再展示（流式只收到 `<signature>` 前缀时
      返回空串）；`ReasoningRow` 改用剥离后的 `text`，纯签名块（剥完为空且与原文字不同）
      整行 `return null`；`conversation.chat.reasoning.body` Body Slot 的 props 因此新增
      `rawText`（`text` 字段仍在，但语义改为 display-ready），`ReasoningContentInput` 不再
      继承 `ReasoningBodyOwnerProps`（只保留 `text` / `running` / `labels`）；分组「最新
      行动」摘要（`process-activity`）也改用 `reasoningText()` 取段落。彩虹流光只用
      `[class*='_title'|'_summary'|'_leading']` 给思考行上色（类名与 CSS 未变），不消费该
      Slot，**无需改**；新行为只会让「只有签名的思考行」不再渲染。
    - `ui-conversation` 会话视图 tab 的 tooltip 策略改为按字形宽度估算（仅估算宽度
      >88px 的 tab 才挂 `Tooltip`），并删除 locale key `session.moreViewsCurrent`
      （「更多会话视图 · {name}」）——本仓库用自建 locale NS，不消费这两个面，**无需改**。
  - **实测验收（0.2.1-rc.5）**：见「DSH 桌面端（Electron）」§实测验收第 7 条（隔离
    `DSH_HOME` + `--from-default-profile web` 自建 profile，桌面端随包 CLI
    `dsh --version` = 0.2.1-rc.5，Playwright / 无头 Chromium）。
- **0.2.1-rc.5 → 0.2.2-rc.1 的 API 迁移**（本仓库已完成的改造，历史基线）：
  逐包下载 npm tarball 比对（**91 个 in-scope `@deepseek-ai/*` 包** = 76 个依赖图包 +
  `dsh-client-web` + `dsh` 主包 + `dsh-typert-generator` / `dsh-api-remote-access` /
  `dsh-jobs` + 白名单可达包，另有 35 个对照包含 `dsh-base` / `dsh-web-app` / 0.2.2 新增包 /
  6+1 个框架三方包；原始证据在 `.agents/upgrade-022-rc1/`，gitignored，方法可复现）。
  **0.2.2 是跨元组的 minor 版本，变化比 rc 内升级大得多**：in-scope 91 个包中
  **31 个 `lib/` 逐字节相同、60 个有字节差异**（多数包新增 de/es/fr/ja/pt/ru 六种
  locale，另有大量未消费的新功能）；**本仓库消费面全部保持兼容，唯一必须的源码改动是
  session-monitor 的 `guardedRoute` 参数类型**（见下）。tarball 里仍然没有 CHANGELOG /
  upgrade-guide。`pnpm typecheck` / `pnpm build` 在 rc.1 下直接通过。
  - **依赖整体升 rc.1（跨元组）**：7 个包的 peer/deps 改 `^0.2.2-rc.1`（root devDeps 与
    balance 的 `dsh-settings` 精确 `0.2.2-rc.1`），bundle `engines.dsh` 改
    `>=0.2.2-rc.1 <0.3.0`；`pnpm-workspace.yaml` 的 87 条 `minimumReleaseAgeExclude`
    整体改 rc.1，并按新版依赖图换掉 2 条、补 2 条（**依赖图 2 换 2**：新增
    `dsh-fs-patch` / `dsh-official-bundles`——`dsh-fs` / `dsh-app-boot` 的新依赖；
    移出 `dsh-ptc-runtime` / `dsh-sandbox-policy`——0.2.2 把 PTC 与沙箱策略并入其它包；
    保持 76 个图内包 + 11 条历史遗留 = 87 条）。删 `pnpm-lock.yaml` +
    `node_modules/` 重解析后 `pnpm peers check` = `No peer dependency issues found`，
    `zod` 仍 dedupe 到 `4.4.3`，lockfile 无旧版本残留。
  - **框架三方包整体升 minor（本仓库 specifier 已跟）**：`cordis` 4.0.5 → **4.1.0**
    （`^4.1.0`；tarball 含 22 个文件变化，用到 `Volatile` / `Context` / `ctx.inject` /
    `ctx.get` / `loader/volatile-update` 的面逐项验证通过）、`schemastery` 3.18.5 →
    **3.19.0**（`lib/types` 逐字节相同，`Schema` 面未变）、`cosmokit` 1.8.6 →
    **1.9.0**（仅版本号变，`Volatile` 面未变）、`cordis-plugin-loader` 1.0.6 →
    **1.1.0**（新增 `resolve.*`，本仓库只用 `loader/volatile-update` 与 `Fiber.entry`）；
    白名单里的 `cordis-plugin-include` / `-group` 同步到 1.1.0（`cordis-plugin-timer`
    升到 1.2.0，但它只是主包的依赖、不进本仓库依赖图）；`zod` 仍精确 `4.4.3`。
  - **`dsh-host-webserver` 新增 resource 路由（本仓库唯一源码适配点）**：
    `webServer.register()` 的类型从 `WebRoute` 放宽为 **`WebRoute | WebResourceRoute`**
    （resource route 用 Fetch `Request`→`Response`，另有 `readResource()`；
    `registerFallback()` 也接受 `{ resource }`）。handler 路由的运行时行为不变，但
    **用 `Parameters<typeof webServer.register>[0]` 取参数类型再取 `.handler` 的代码会
    TS2339 编译失败**——session-monitor 的 `guardedRoute` 因此改用具名
    `import type { WebRoute }`。另：`webserver/index-inject` 事件新增第二个 `peer` 参数、
    `renderIndex(html, peer)` / `collectIndexInjections(peer)`（本仓库未使用）。
  - **Host 其余面**：`dsh-settings` 只有内部适配（`owner.ctx.fiber` /
    `entry.fiber.effectiveConfig`），公开 `SettingsForms` API 与 volatile 语义未变——
    隔离实例实测 GET revision 0 → POST `bindings` 200、revision 0→1、凭据脱敏、陈旧
    revision 400 拒绝、值落盘 profile；`dsh-session` 重构 store-owned Session 的
    enter/announce 发布路径、`TurnEndReasonMap.error.code` 新增 `TOOL_ACTIVATION_FAILED`
    （本仓库 turn-end schema 用 `reason: z.string()` 容错）；`dsh-session-projection`
    新增 `SessionProjectionSummaryExcluded` 标记与 `summaryKeys()`（注册/重放语义重构，
    `ProjectionDefinition` + `stateVersion` 写法不变）；`dsh-session-persistence` 仅新增
    可选 `location?`；`dsh-app-boot` 大重构（profile 模板与官方 bundle 清单拆到新包
    `@deepseek-ai/dsh-official-bundles`，`RETIRED_BUNDLES` 目前只含
    `@deepseek-ai/dsh-experimental-schedule-bundle`），但 **`engines.dsh` 评估逻辑逐行
    未变**（存在则只由它决定、`includePrerelease`、`workspace:` 非法），本 bundle 的
    `>=0.2.2-rc.1 <0.3.0` 被接受；`dsh-package-manifest` 类型面新增可选
    `optionalDependencies` / `dsh.bundle.platforms` / `dsh.bundle.listedByDefault`；
    `dsh-api-remotes` 大量 remote 常量重编号但 `ctx.remote.$mount` 语义未变；
    `dsh-jobs` / `dsh-home-paths` / `dsh-credentials` / `dsh-api-job-controller` 的
    `lib/` 逐字节相同。
  - **线协议：strict codec 形状未变**（仍 `{ mode:'strict', typeSymbol, create: () =>
    ZodType }` 惰性工厂，registry 仍拒绝无 `create()` 的 codec）；`dsh-typert-protocol`
    新增的是 resource `resolve` 声明（`field` xor `resolve`），与本仓库的 Remote 定义
    无关 → **`packages/dsh-balance/lib/typert.*` 无需重生成**。
  - **客户端消费面兼容，但有两条新语义要记**：
    - **种子模块表仍是同一张 11 项表**（`getStaticModules()` 与 rc.5 逐项相同；
      `dsh-client-web/lib/index.js` 的文件 SHA 因 `AppWebEntry` 新增 `resolveAsset`
      透传而变，不再是 0.2.1 的 `6C7C849F…`）。6 个 bundle 的外部 `require()` 仍只有
      react / react-jsx / client-store / ui-slots / ui-primitives，**无需**
      `dsh.client.external`；隔离实例实测从 0.2.2 页面 assets 提取到同样 11 项。
    - **`SessionProjectionMap` 新增 summary 排除标记**：`contextPressure` /
      `contextBreakdown` 在 0.2.2 被标成 `SessionProjectionSummaryExcluded`，不再出现在
      `SessionSummary.projectionValues`；`tokenUsage` / `workingDirectory` / `goal` 仍在
      summary 里（token-crit 的 token 投影与会话监控的 cwd / goal 读法继续有效）。
  - **客户端其余消费面逐项未变**：`ui-layout` 的 `shell.overlay` / `shell.bottom` 槽声明
    与 props（新增的是内部 `foldedLandscape` 注入与 sidebar `drawer`）；`ui-session` 的
    `useSessions` / `useSessionStatus`（新增 `whenAccess()`）；`ui-plugin-manager` 的
    `plugins.tab` / `plugins.row.config` / `PluginConfigViewProps`；`ui-conversation` 的
    `conversation.input.left|right`（新增 `insertQuote` / `sending` phase 等输入面增量）；
    `ui-primitives` 的 **`TextShimmer` 实现与 props 逐行未变**、本仓库用的 13 个图标全在
    （新增 20 个模块是纯增量）；`ui-chat` 的彩虹流光 DOM 契约全部保留
    （`data-chat-flow` / `data-chat-flow-kind` / `data-chat-group-key` / `data-chat-turn` /
    `data-chat-motion` / `data-turn-process` / `data-shimmer` 与 `_title` / `_summary`
    类名后缀）；`client-store` 只把开发期 `devFreeze` 改成 no-op；`client-locale` 新增
    6 种语言；`dsh-base` / `dsh-web-app` 的 `cordis.patch.yml` 新增官方行
    （tool-executor-native/ptc、ui-file-actions、ui-context-menu、ui-file-drag、
    message-quotes、deliverable-file-references），删除 `ui-deepseek-model-label-1017` /
    `tool-subagent-list-agents`，不碰本仓库使用的槽。
  - **实测验收（0.2.2-rc.1）**：见「DSH 桌面端（Electron）」§实测验收第 8 条（隔离
    `DSH_HOME` + `--from-default-profile web` 自建 profile，桌面端随包 CLI
    `dsh --version` = 0.2.2-rc.1，Playwright / 无头 Edge；证据与可复跑探针在
    `.agents/upgrade-022-rc1/verify/`）。
- **0.2.2-rc.1 → 0.2.2-rc.3 的 API 迁移**（本仓库已完成的改造，历史基线）：
  逐包下载 npm tarball 比对（rc.1 / rc.3 各 91 个 in-scope `@deepseek-ai/*` + `dsh-base` /
  `dsh-web-app` + 7 个框架三方包，共 193 个 tarball；原始证据在
  `.agents/upgrade-022-rc3/diffs/`，gitignored，`_fetch.mjs` / `_hash.mjs` / `_graph.mjs`
  可复跑）。结论是「**Host 侧、线协议、种子模块表与本仓库消费的客户端 API 零改动**」：
  **无需任何 `src/**` 适配**，`pnpm typecheck` / `pnpm build` 在 rc.3 下直接通过；唯一必须
  跟随的是 zod 精确版本。
  - **rc.3 的 tarball 首次附带 `src/` 与全部 `*.map`**（如 `ui-chat` 117→452 文件、
    `dsh-client-ui-primitives` 155→538、主包 `dsh` 20→532 含 `docs/` 与 PNG/SVG）——
    逐文件 diff 的「added」绝大多数是打包形态变化，不是 API 变化，比对时先排除
    `*.map` / `docs/` / README。rc.3 也首次带 `docs/upgrade-guide/`，但目录只到
    `v0.2.2-rc.1`，**rc.2 / rc.3 没有自己的迁移文档**（rc.1→rc.2 共 19 条，其中与本仓库
    相关的 3 条：`account` Remote 改由 `dsh-deepseek-account` 提供但**名称与参数保留**、
    macOS `data-window-drag-exclude`（我们用 `overlayTopInset()` 整窗避开，不依赖自动
    no-drag，仅 Windows 可测）、`BundleInfo.updatable` → `update`（本仓库不读
    `listBundles`）——均无需改代码）。
  - **zod 全线上调 4.4.3 → 4.6.6**：rc.3 的 harness 包全部精确依赖 `4.6.6`
    （`dsh-typert-protocol` 与 `dsh-working-directory` 也从 `^4.4.3` 收成精确 `4.6.6`）。
    本仓库 `packages/dsh-balance/package.json` 与
    `packages/dsh-client-ui-session-monitor/package.json` 同步精确钉 `4.6.6`（npm 上
    `latest` 已是 4.6.7，写 `^` 会再解析出第二份 zod → `ProjectionDefinition` 的
    `ZodType` 跨版本不匹配 TS2322/TS2589 + tsc OOM），`scripts/build.mjs` 的内联 zod
    注释同改。
  - **依赖整体升 rc.3**：7 个包 peer/deps 与 root devDeps 改 `^0.2.2-rc.3` / 精确
    `0.2.2-rc.3`，bundle `engines.dsh` 改 `>=0.2.2-rc.3 <0.3.0`，
    `scripts/install-profile.mjs` 的 `MIN_DSH_VERSION` 改 `0.2.2-rc.3`；
    `pnpm-workspace.yaml` 白名单 93 → **94 条**（88 条 rc.3 DSH + 6 条框架），**唯一新增
    `@deepseek-ai/dsh-error@0.2.2-rc.3`**——被 `dsh-attachment` / `dsh-jobs` / `dsh-llm` /
    `dsh-sandbox` / `dsh-subprocess` / `dsh-working-directory` 以精确 peer 引入，是上游内部
    `HarnessError` 基类，本仓库不 import。排除框架包后依赖图 79 → **80 个包，无包移出**；
    框架三方包版本线未变（`cordis` 4.1.0 / `schemastery` 3.19.0 / `cosmokit` 1.9.0 /
    `cordis-plugin-loader` 1.1.0）。删 `pnpm-lock.yaml` + `node_modules/` 重解析后
    `pnpm peers check` = `No peer dependency issues found`，`zod` 只解析出 `4.6.6`，
    lockfile 无 rc.1/rc.2 残留。
  - **Host / wire 面逐字节未变**：`dsh-host-webserver`（`WebRoute | WebResourceRoute`、
    `register()` 语义）、`dsh-settings`（`describe` / `update` / `replace` / `mutate`）、
    `dsh-credentials`、`dsh-session-persistence`（`list()` 快照与 `open(id, 'read')` 句柄）、
    `dsh-typert-registry`（仍以 `strict codec has no create() factory` 拒绝旧形状，
    `TypertRemoteCodecSpec.create: () => ZodType` 未变，`validateCodec` **没有 zod
    instanceof** → **`packages/dsh-balance/lib/typert.*` 无需重生成**）；
    `dsh-session` 的 `TurnEndReasonMap` 与 `tool/result` payload 逐字未变（
    `data.message.source.callId` / `toolCallId` 仍在，会话监控读法有效），只新增
    `append(readonly SessionEventInput[])` 数组重载与事件类型 `'team/mode'`；
    `dsh-session-projection` 的 `stateVersion: number` 仍必填、`SessionProjectionSummaryExcluded`
    未动（`turn-end-projection.ts` 无需 bump）；`dsh-api-remotes` 的 `ctx.remote.$mount`
    与 `account/getBalance` 语义未变（account 提供者换成 `dsh-deepseek-account`，本仓库按
    **namespace 名**查找，`SessionId` 仍从 `dsh-api-remotes/client` 再导出）；
    `dsh-app-boot` 的 `engines.dsh` 评估逐行未变（`Object.hasOwn(engines,'dsh')` 存在则只由
    它决定、`semver.satisfies(..., { includePrerelease: true })`），新增的只是
    `assertBundlePlatform` 的 `wsl` 别名与 `.env` 分层端点名。
  - **客户端消费面逐项未变**：种子模块表仍是同一张 11 项表（react ×4 / cordis / zod /
    `@tanstack/react-virtual` / client-store / ui-slots / ui-primitives / ui-dockkit）；
    `data-*` 属性集合 84 → 87、**删除集为空**（新增仅 `data-chat-history` /
    `data-generation-continuation` / `data-min`），彩虹流光依赖的 CSS 后缀计数逐项相同
    （`_title` 28/28、`_summary` 13/13、`_leading` 8/8、`_chevron` 17/17、
    `_durationNumber` 2/2）；`TextShimmer` 的 d.ts 逐字节相同、13 个图标全在；
    `conversation.input.left|right` 槽声明与 props 逐字节一致；
    `widgets.config` / `shell.overlay` / `shell.bottom` / `plugins.tab` /
    `plugins.row.config` / `PluginConfigViewProps` 未变；locale 只删 3 个本仓库零引用的
    key。6 个 bundle 的外部 `require()` 仍只有 react / react-jsx / client-store /
    ui-slots / ui-primitives，**无需** `dsh.client.external`。
  - **实测验收（0.2.2-rc.3）**：见「DSH 桌面端（Electron）」§实测验收第 9 条（隔离
    `DSH_HOME` + `--from-default-profile web` 自建 profile，桌面端随包 CLI
    `dsh --version` = 0.2.2-rc.3，HTTP 探针 33/33、浏览器探针 15/20 + 2 项修正复验全过；
    证据与可复跑探针在 `.agents/upgrade-022-rc3/verify/`）。
- **0.2.2-rc.3 → 0.2.2-rc.5 的 API 迁移**（本仓库已完成的改造，历史基线）：
  逐包下载 npm tarball 比对（两版各 349 个 BFS 可达包 = 339 个 in-scope `@deepseek-ai/*`
  ——含 `libreoffice-kit*` / `node-addon-system*` 这类平台可选二进制，本仓库并不依赖——
  + 7 个框架三方包 + `dsh` 主包 + `dsh-base` / `dsh-web-app` 两个 profile 基座；图外的 4 个
  叶子包 `dsh-client-web` / `dsh-typert-generator` / `dsh-deepseek-account` /
  `dsh-api-terminal-controller` 由 `_extra.mjs` 单独比对；原始证据在
  `.agents/upgrade-022-rc5/diffs/`，gitignored，四个脚本可复跑）。结论是「**纯版本号升级，
  `src/**` 零改动**」：349 个里**只有 16 个有 `lib/` 字节差异，且没有一个是本仓库的消费面**；
  331 个 `lib/` 逐字节相同（其中 18 对两版同版本、完全没动：7 个 harness 内部框架包 + 11 个
  平台二进制包；另 313 个只改了 `package.json`）；剩 2 个平台二进制包没取全
  （`libreoffice-kit-{darwin-x64,win32-x64}`，版本线 `0.2.3-rc.4`，本仓库不消费）。
  `pnpm typecheck` / `pnpm build` 在 rc.5 下直接通过。
  - **有代码变化的 16 个包（读到即按 rc.5 写法，本仓库均未消费）**：`dsh-api-remotes`
    （`lib/client.js` 只差 2 个字符——一处 `sourceLocation` 的 `line:152` → `line:174`，
    文件长度仍 1160899，**typert 方法集 158 个两版逐项相同、无增无删**，`account/*`
    与 `ctx.remote.$mount` 全在）、`dsh-client-modules`（`lib/index.js` 只差内嵌的
    commit 哈希 `"6b729fe"` → `"3f85d88"`，长度仍 47553，`window.__ModuleLoader__` /
    `.load({ id, factory })` 装载契约未变）、`dsh-llm` + `dsh-llm-deepseek`
    （`stop_reason: "refusal"` 现在报 `CONTENT_REFUSED` 而不是 `MALFORMED_RESPONSE`，见
    `docs/upgrade-guide/v0.2.2-rc.3/deepseek-refusal-code`；本仓库 turn-end schema 用
    `reason: z.string()`，本来就容错）、`dsh-web` + `dsh-web-search-deepseek` + 三个
    `dsh-client-ui-settings-*`（搜索 Provider 改为按模型路由自动选，base 组合不再写死
    `searchProvider: deepseek-search-api`，见
    `docs/upgrade-guide/v0.2.2-rc.4/web-search-deepseek-model-default`）、
    `dsh-session-persistence-jsonl`（`worker.cjs`）、`dsh-client-ui-sidebar`、
    `dsh-experimental-liveshare`、`dsh-repeat-tool-reminder`、`dsh-tmux-context`、
    `dsh-tool-cordis`、`dsh-tool-web`。
  - **Host / wire 面逐字节未变**：`dsh-host-webserver`、`dsh-settings`（`describe` /
    `update` / `replace` / `mutate`）、`dsh-credentials`、`dsh-session`、
    `dsh-session-projection`（`stateVersion` 仍必填、`SessionProjectionSummaryExcluded`
    未动 → `turn-end-projection.ts` 无需 bump）、`dsh-session-persistence`、
    `dsh-typert-protocol` / `-registry`（strict codec 仍要求 `create()` 惰性工厂，
    registry 仍以 `strict codec has no create() factory` 拒绝旧形状 →
    **`packages/dsh-balance/lib/typert.*` 无需重生成**）、`dsh-jobs`、
    `dsh-api-job-controller` / `-session-controller` / `-workspace-controller` /
    `-remote-access`、`dsh-app-boot`（`engines.dsh` 评估逐行未变）、
    `dsh-package-manifest`、`dsh-home-paths`、`dsh-token-meter`、`dsh-deepseek-account`
    （`account/*` Remote 名称与参数不变，余额看板读法有效）。
  - **客户端消费面逐字节未变**：`dsh-client-web`（`lib/index.js` 的 SHA 与 rc.3 相同 →
    **种子模块表仍是同一张 11 项表**，6 个 bundle 的外部 `require()` 全在表内，
    **无需** `dsh.client.external`）、`dsh-client-store`、`dsh-client-locale`、
    `dsh-client-ui-layout` / `-session` / `-chat` / `-conversation` / `-primitives` /
    `-slots` / `-renderer` / `-plugin-manager` / `-workspace`（`ui-dockkit` 只在壳的
    种子模块表里出现、仓库不作依赖，没有独立 tarball 可比）；
    `shell.overlay` / `shell.bottom` / `widgets.config` / `plugins.tab` /
    `plugins.row.config` / `PluginConfigViewProps` / `conversation.input.left|right` /
    `useSessions` / `useSessionStatus` / `ctx.jobs` / `ctx.uiWorkspace.openSession` /
    `TextShimmer` / 彩虹流光依赖的 `data-chat-*` 与 CSS 类名后缀全部未变。
  - **唯一的结构性改动**在 profile 基座：`@deepseek-ai/dsh-base/cordis.patch.yml` 删掉了
    `web` 行的 `config.searchProvider: deepseek-search-api`（只留 `fetchProvider: http`），
    改由 `dsh-web` 按模型路由自动选。本仓库不读这些设置，无需改。
  - **依赖整体升 rc.5**：7 个包 peer/deps 与 root devDeps 改 `^0.2.2-rc.5` / 精确
    `0.2.2-rc.5`，bundle `engines.dsh` 改 `>=0.2.2-rc.5 <0.3.0`，
    `scripts/install-profile.mjs` 的 `MIN_DSH_VERSION` 改 `0.2.2-rc.5`；
    `pnpm-workspace.yaml` 白名单 **94 条原样只改版本号**（依赖图包集合无进出：
    `added: (none)` / `removed: (none)`，`pnpm install` 未增删条目）；框架三方包
    **不是那次 tarball 差分的结论**（差分里的 7 个「framework」行是 harness 自己钉的
    `-alpha.2` 线、两版同版本），本仓库的结论来自 lockfile 实测：rc.3 与 rc.5 两次安装
    都解析成 `cordis` 4.1.0 / `schemastery` 3.19.0 / `cosmokit` 1.9.0 /
    `cordis-plugin-{group,include,loader}` 1.1.0；`zod` 仍精确 `4.6.6`
    （rc.5 的 harness 包仍精确依赖 4.6.6，npm 上 `latest` 已是 4.6.7）。删
    `pnpm-lock.yaml` + `node_modules/` 重解析后 `pnpm peers check` =
    `No peer dependency issues found`，lockfile 无 `0.2.2-rc.[0-4]` 残留、`zod` 只解析出
    `4.6.6`。
  - **`dsh web` 的 GUI 入口要先拿 token 换 cookie**（rc.5 实测；与
    `docs/user/guide/public-deployments` 的描述一致，不是 rc.5 新增的语义，写探针时注意）：裸 `GET /`
    返回 **401**，启动行打印的 `?token=…` 用一次会回 **303 +
    `Set-Cookie: dsh-auth-<hash>=v1.<base64>.<sig>`**，之后才是 200；插件自己注册的
    `/_dsh/*` 裸路由仍按 `rejectRouteRequest()` 放行 loopback。
  - **实测验收（0.2.2-rc.5）**：见「DSH 桌面端（Electron）」§实测验收第 10 条（隔离
    `DSH_HOME` + `--from-default-profile web` 自建 profile，桌面端随包 CLI
    `dsh --version` = 0.2.2-rc.5，HTTP 探针 14/14、浏览器探针 20 项里 15 项直接通过 +
    2 项探针假阴性复验 PASS、干净 home 复跑 6/6 零 error 零 4xx；证据与可复跑探针在
    `.agents/upgrade-022-rc5/verify/`）。
- **0.2.2-rc.5 → 0.3.0-rc.1 的 API 迁移**（本仓库已完成的改造，历史基线）：
  逐包下载 npm tarball 比对（两版各 374 个 tarball：BFS 依赖图 349 → 399 个包）
  ——**0.3.0 是跨 minor 元组的大版本升级**：407 个包参与比对，framework 7 个全部
  `lib/` 逐字节相同，in-scope 375 个里 **237 个 `lib/` 有变更**，profile 基座
  `dsh-web-app` 4 文件变、`dsh-base` 未变，主包 `dsh` 18 文件；依赖图 **61 增 8 减**
  （新增 `dsh-client-ui-{dockkit,react,responsive,session-panel,session-status}`、
  `dsh-session-data` / `dsh-session-store` / `dsh-deepseek-auth` / `dsh-host-authentication-token` /
  `dsh-timeline` / `dsh-tool-document` 等，移出 `dsh-client-ui-settings-plugins` /
  `dsh-tool-executor-{native,ptc}` / `dsh-tool-office` / `dsh-tool-working-directory` 等）；
  原始证据在 `.agents/upgrade-030-rc1/diffs/`（`_fetch.mjs` / `_hash.mjs` / `_extra.mjs` /
  `_api.mjs` / `_dom.mjs`，gitignored，可复跑）。`pnpm typecheck` / `pnpm build` 在
  rc.1 下通过（下方四处源码适配之后）。
  - **依赖整体升 rc.1（跨元组）**：7 个包的 peer/deps 改 `^0.3.0-rc.1`（root devDeps 与
    balance 的 `dsh-settings` 精确 `0.3.0-rc.1`），bundle `engines.dsh` 改
    `>=0.3.0-rc.1 <0.4.0`，`scripts/install-profile.mjs` 的 `MIN_DSH_VERSION` 改
    `0.3.0-rc.1`；`pnpm-workspace.yaml` 白名单 94 → **96 条**（整体改 `0.3.0-rc.1`，
    **新增 2 条** `@deepseek-ai/dsh-session-data` / `@deepseek-ai/dsh-session-store`——
    0.3.0 的新会话栈，被 `dsh-api-session-controller` 等以精确 peer 引入）。删
    `pnpm-lock.yaml` + `node_modules/` 重解析后 `pnpm peers check` =
    `No peer dependency issues found`，`zod` 仍只解析出 `4.6.6`。
  - **框架三方包整体升 minor（本仓库 specifier 已跟）**：`cordis` 4.1.0 → **4.2.0**
    （`^4.2.0`）、`schemastery` 3.19.0 → **3.20.0**、`cosmokit` 1.9.0 → **1.10.0**、
    `cordis-plugin-loader` 1.1.0 → **1.2.0**（`cordis-plugin-{group,include}` 同步 1.2.0）；
    白名单里的这 6 条也一起改。`zod` 仍精确 `4.6.6`。
  - **客户端运行时换成 React 19**（`docs/upgrade-guide/v0.2.3-alpha.2/react-19-client-runtime`）：
    壳提供 React 19.3、按 `@types/react` 19.3 编译，DSH 不再支持 React 18。本仓库的适配：
    6 个包的 peer `react` 由 `^18.2.0` 改 **`^19.3.1`**（全仓库无 `from 'react-dom'` import，
    故不声明 react-dom），root devDeps `@types/react` 由 `^18.2.0` 改 **`~19.3.0`**；
    React 19 删了全局 `JSX` 命名空间，`packages/dsh-balance/src/client/icons.tsx` 的 15 处
    `JSX.Element` 改 **`React.JSX.Element`**（`import type React from 'react'` 与
    `import type { ReactNode, SVGProps } from 'react'` 必须分两行——type-only import
    不能同时带默认与具名绑定，否则 TS1363）。四个 react 说明符仍由壳的种子模块表提供。
  - **`useSessionStatus` 迁到新包 `@deepseek-ai/dsh-client-ui-session-status`**：它仍在
    `GlobalStandardProps` 上（`lib/types/client/status.d.ts` 的声明合并），但声明合并的
    归属包变了——只注入 `dsh-client-ui-session` 不再带这个钩子。session-monitor 因此
    在 `package.json` 的 `dsh.client.inject` 与 `peerDependencies` 加该包，并在
    `cards.tsx` / `SessionMonitorWidget.tsx` 各加一行
    `import type {} from '@deepseek-ai/dsh-client-ui-session-status/client'`；官方
    `dsh-web-app` 的 `cordis.patch.yml` 已含 `ui-session-status` 行（紧跟 `ui-session`），
    声明式 inject 安全。该包另提供 `ctx.uiSession.sessionStatus`（`SnapshotSelectorHook`
    背后的 roster）与 Host 侧 Remote `sessionStatus/follow` + `sessionStatus/mark`。
  - **`ctx.sessionProjectionCache.cachedSnapshot()` 被删除**
    （`docs/upgrade-guide/v0.2.3-alpha.4/projection-cache-cached-snapshot-options`）：
    缓存上只剩 `checkpointRowsFor(data)` / `checkpointRowsForHeader(header, options?)`
    （返回的 `SessionStoredStateRows` **未解码**）。零 I/O 读值改走
    `ctx.sessionProjections.getProjectionsFromCache(header, keys?, { acceptLowerFormatVersion })`
    → `ProjectionSnapshot | undefined`（`ProjectionSnapshot` 新增 `meta` 与可选 `error`）。
    `desktop-snapshot.ts` 的冷行 `blank` / `lastPromptAt` 因此改成
    `ctx.get('sessionProjections')` 读 `['sessionListMetadata']`（`sessionListMetadata`
    投影由新包 `@deepseek-ai/dsh-session-query` 的 `sessionListMetadataDefinition` 提供，
    字段仍是 `blank: boolean` / `lastPromptAt: number | null`，形状未变）。
  - **`WebRoute.auth` 默认 `required`**（`docs/upgrade-guide/v0.2.2-rc.2/connection-page-peer`）：
    0.3.0 的 `webServer.register()` / `registerFallback()` / `registerUpgrade()` 每条路由
    先过 `authorize()`，`auth` 省略即 `required`（未认证 401、无 bail 结果 503、`deny` 403）。
    `ctx.connection.requestRejection()` **已删除**，改为 `ctx.connection.admit(request)`
    + `webserver/authorize` bail 事件。本仓库两个 `src/route-trust.ts`（balance /
    session-monitor，逐字节相同、build.mjs 断言同步）因此从「handler 前置门禁函数」
    重写为**策略选择器**：导出 `routeAuth(request): 'anonymous' | 'required'`——
    loopback Host 且无转发头 → `'anonymous'`，其余 `'required'` 交给壳的认证/源站栅栏；
    balance 的 `webServer.register({ …, auth: routeAuth, handler })` 与 session-monitor 的
    `guardedRoute = (route: WebRoute) => webServer.register({ ...route, auth: routeAuth })`。
    实测：loopback 200、loopback + `X-Forwarded-For` 401、不受信 `Host: example.com` 403。
  - **`SessionSummary` 多了一等 `cwd` 字段**（`displayTitle` 语义为持久标题 → 项目
    basename → session id；`projectionValues` 变成 `Partial<...>` 且冷行可能整块缺失）：
    session-monitor 的 `workingDirectoryOf(row)` 改为优先读 `row.cwd`、再退回
    `row.projectionValues.workingDirectory`。`tokenUsage` / `goal` 仍默认进 summary
    （0.3.0 的规则是 `summary: wire.summary !== false`，显式 false 才排除）。
  - **`SessionOrigin` 扩为 `'subagent' | 'side' | 'rewind'`**：本仓库 `DesktopSessionRow.origin`
    仍只收 `'subagent'`（页面只用它判 subagent 徽标），两个赋值点改成收窄写法
    `...(meta.origin === 'subagent' ? { origin: 'subagent' as const } : {})`。
  - **`@deepseek-ai/dsh-session` 不再是插件包**（`docs/upgrade-guide/v0.2.3-alpha.*/session-store-package`）：
    `Session` / `SessionStore` 变为 interface，实现类迁到 `dsh-session-store`，组合改挂
    后者；会话数据迁入 `dsh-session-data`（`ctx.sessionData`）。本仓库只 `import type`，
    方法面（`snapshotEvents` / `get` / `list`）未变，**无需改代码**。
  - **种子模块表仍是同一张 11 项表**（`dsh-client-web` 的 `PLATFORM_MODULES`：
    react ×4 / cordis / zod / `@tanstack/react-virtual` / client-store / ui-slots /
    ui-primitives / ui-dockkit），6 个 bundle 的外部 `require()` 全在表内，**无需**
    `dsh.client.external`；`ui-slots` / `ui-primitives` / `ui-dockkit` 变成 0.3.0 的
    `immediately: true` 动态插件包（包根是空 Host 入口），但已构建插件
    `require('<包名>')` 仍等价于 `require('<包名>/client')`，本仓库的根路径 import 可继续。
  - **其余消费面逐项未变**（`_api.mjs` 按 `export declare` 行比对 + `_dom.mjs` 按
    `data-chat-*` / CSS 后缀计数比对）：`SlotRegistry.register` 两个重载、
    `GlobalStandardProps` 合并点、`PropsRuntime` / `ScopeStandardProps`、
    `SettingsForms`（`describe` / `update` / `replace` / `mutate`）、`credentialRef`、
    `ProjectionDefinition`、`conversation.input.left|right` 槽声明、`plugins.tab` /
    `plugins.row.config` / `PluginConfigViewProps`、`shell.overlay` / `shell.bottom`、
    `TextShimmer`、13 个图标全在；ui-chat / ui-conversation / ui-primitives 的
    `data-chat-*` 与 `_title` / `_summary` / `_leading` / `_chevron` / `_durationNumber`
    后缀**只增不减**（`data-*` 属性集合无删除）。新增的 `hoc-slot-children-outlet` /
    `list-item-roots` / `factory-content-roots` 只是给 slot 输出加
    `display: contents` 包裹层——布局零影响，但插入 DOM 层，改 `>` / 兄弟选择器时注意。
  - **实测验收（0.3.0-rc.1）**：见「DSH 桌面端（Electron）」§实测验收第 11 条（隔离
    `DSH_HOME` + `--from-default-profile web` 自建 profile，桌面端随包 CLI
    `dsh --version` = 0.3.0-rc.1，HTTP 探针 14/14、浏览器探针 20/20；证据与可复跑探针在
    `.agents/upgrade-030-rc1/verify/`）。
- **0.3.0-rc.1 → 0.3.0-rc.2 的 API 迁移**（本仓库已完成的历史基线）：
  逐包下载 npm tarball 比对（BFS 依赖图 399 → 398 个包：无新增、移出
  `@deepseek-ai/dsh-cua-bundle`；in-scope 366 个包里 34 个 `lib/` 有字节差异，含 `.map`，
  多数只是版本号、构建号或内嵌 `.map`）。原始证据在 `.agents/upgrade-030-rc2/diffs/`
  （`_fetch.mjs` / `_hash.mjs` / `_extra.mjs` / `_api.mjs` / `_dom.mjs` / `_src.mjs`，
  gitignored，可复跑）。结论：**同一 0.3.0 元组内的纯依赖基线升级，`src/**` 零改动**；
  `pnpm typecheck` / `pnpm build` / `pnpm -r pack` 直接通过。
  - **依赖整体升 rc.2**：7 个包的 peer/deps 改 `^0.3.0-rc.2`（root devDeps 与 balance 的
    `dsh-settings` 精确 `0.3.0-rc.2`），bundle `engines.dsh` 改
    `>=0.3.0-rc.2 <0.4.0`，`scripts/install-profile.mjs` 的 `MIN_DSH_VERSION` 改
    `0.3.0-rc.2`；`pnpm-workspace.yaml` 白名单 96 → **97 条**（91 条 rc.2 DSH + 6 条框架），
    **唯一新增**是 `pnpm install` 自动追加的
    `@deepseek-ai/dsh-client-ui-session-status@0.3.0-rc.2`。删 `pnpm-lock.yaml` +
    `node_modules/` fresh resolve 后 `pnpm peers check` = `No peer dependency issues found`，
    lockfile 无 `0.3.0-rc.1` / `0.2.2-rc.` 残留。框架实际解析仍是 `cordis 4.2.0` /
    `cordis-plugin-{group,include,loader} 1.2.0` / `cosmokit 1.10.0` / `schemastery 3.20.0`，
    `zod` 仍只解析出 `4.6.6`（依赖图清单里框架行显示 `alpha.4` 是上游 `tags.next` 的钉法，
    不要跟，以 lockfile 实测为准）。
  - **客户端/插件页唯一真实增量在 `dsh-client-ui-plugin-manager`**：新增 root keyed 槽
    `plugins.item.control`（owner `{}`）与 `pluginNavigation.openItem(id)`；插件卡片/详情头
    改用 `itemArtwork(id, icon?)` + 行 `rowIcons` 并渲染该槽，CSS 删 `dsh-cua-bundle` 专属
    规则。本仓库消费的 `plugins.tab` / `plugins.row.config` / `PluginConfigViewProps`
    契约逐项未变（只是 `PluginManagerPageProps` 的 PropsRenderSlots 联合多了一个成员），
    未使用新槽/openItem，无需改。
  - **Host / wire 与其余客户端消费面无破坏性变化**：`dsh-api-session-controller`（仅注释
    RFC 路径）、`dsh-client-ui-chat`（仅注释链接）、`dsh-session-projection` / `-cache`
    （仅注释改 Design rationale）、`dsh-client-modules` / `dsh-client-ui-settings` /
    `-deliverables` / `dsh-client-file-upload` 等的源码差异是注释或构建元数据；
    `dsh-client-ui-{connectors,settings-account,settings-general,sidebar}`、`dsh-timeline`、
    `dsh-exec-host` 的 lib 差异只是内嵌版本号/构建号。本仓库消费的 `dsh-host-webserver`、
    `dsh-settings`、`dsh-credentials`、`dsh-session*`、`dsh-typert-registry`（strict codec
    仍要求 `create()` 惰性工厂）、`data-chat-*` 与 CSS 后缀、`shell.overlay` /
    `shell.bottom`、`conversation.input.left|right`、`TextShimmer`、本仓库用到的图标、
    `plugins.*` 既有契约均未破坏性变化；`lib/typert.*` 无需重生成；种子模块表仍是同一张
    11 项表，6 个 bundle 的外部 `require()` 全在表内。
  - **上游 CUA 整理（本仓库未消费、无需适配）**：rc.2 从依赖图/`OPTIONAL_BUNDLES` 等移除
    `@deepseek-ai/dsh-cua-bundle`；`dsh-app-boot` 新增 `migrate-cua.ts`，在加载 profile 时
    迁移旧的 cua bundle 行，并新增第三方依赖 `yaml: ^2.8.1`；`dsh-web-app` 新增
    `cua.patch.yml` 与 CUA `optionalDependencies`；`dsh-official-bundles` 的 profile 模板
    新增 `cua-mcp`；`dsh-client-ui-session-panel` 仅活动面板折叠预算简化。本仓库的
    `cordis.patch.yml` / profile 安装脚本不挂 CUA，不受影响。
  - **实测验收（0.3.0-rc.2）**：见「DSH 桌面端（Electron）」§实测验收第 12 条（隔离
    `DSH_HOME` + `--from-default-profile web` 自建 profile，桌面端随包 CLI
    `dsh --version` = 0.3.0-rc.2，HTTP 探针 14/14、无头 Edge 浏览器探针 20/20；证据与可复跑
    探针在 `.agents/upgrade-030-rc2/verify/`）。
- **0.3.0-rc.2 → 0.3.0-rc.3 的 API 迁移**（本仓库已完成，历史基线）：
  逐包下载 npm tarball 比对（两版依赖图各 398 个包，无新增、无移出；760 个 tarball 解包
  无失败，框架 `alpha.4` 两版相同故未重复取；in-scope 364 个包中 332 个 `lib/` 逐字节
  相同、21 个 `lib/` 有字节差异、11 个为图外/单侧产物等非同等比对项；另有图外 4 个叶子包
  单独核对）。原始证据在 `.agents/upgrade-030-rc3/diffs/`（`_fetch.mjs` / `_hash.mjs` /
  `_extra.mjs` / `_api.mjs` / `_dom.mjs` / `_src.mjs`，gitignored，可复跑；
  `evidence.json`、`all-packages-summary.tsv`、472 个编译物文本 diff 与 73 个源码 diff）。
  结论：**同一 0.3.0 元组内的依赖基线升级，本仓库消费面兼容、无需源码适配**（仅
  `client-ui-token-crit/src/client/index.ts` 的文件头注释同步版本号）；上游有未消费的
  新增行为（见下）。`pnpm typecheck` / `pnpm build` / `pnpm -r pack --dry-run` 直接通过。
  - **依赖整体升 rc.3**：7 个包的 peer/deps 改 `^0.3.0-rc.3`（root devDeps 与 balance 的
    `dsh-settings` 精确 `0.3.0-rc.3`），bundle `engines.dsh` 改
    `>=0.3.0-rc.3 <0.4.0`，`scripts/install-profile.mjs` 的 `MIN_DSH_VERSION` 改
    `0.3.0-rc.3`；`pnpm-workspace.yaml` 白名单仍是 **98 条**（92 条 rc.3 DSH + 6 条框架
    白名单，安装未增删条目）。删 `pnpm-lock.yaml` + `node_modules/` fresh resolve 后
    `pnpm peers check` = `No peer dependency issues found`，lockfile 无 `0.3.0-rc.1` /
    `0.3.0-rc.2` / `0.2.x` DSH 残留。框架依赖在 package.json 中仍写 semver range、不随
    upstream `alpha.4`；fresh resolve 比上一轮前移 patch 到 `cordis 4.2.1` /
    `cordis-plugin-{group,include,loader} 1.2.1` / `cosmokit 1.10.1` /
    `schemastery 3.20.1`，`zod` 仍只解析出 `4.6.6`，客户端 `react` 为 `19.3.1`。
  - **Host / wire 与客户端消费面均未破坏性变化**：直接声明的 dsh 包除 `dsh-api-remotes`
    外 `lib/` 全部逐字节相同（含 `dsh-host-webserver`、`dsh-settings`、`dsh-credentials`、
    `dsh-session*`、`dsh-jobs`、`dsh-api-{job,session,workspace}-controller`、
    `dsh-typert-protocol` / `-registry`、`dsh-package-manifest`、`dsh-app-boot`、
    `dsh-token-meter`、`dsh-deepseek-account` 与 `client-ui-{layout,session,chat,conversation,
    primitives,slots,renderer,plugin-manager,workspace,session-status,session-panel}` /
    `client-store` / `client-locale`）；`shell.overlay` / `shell.bottom` / `widgets.config` /
    `plugins.tab` / `plugins.row.config` / `PluginConfigViewProps` /
    `conversation.input.left|right` / `useSessions` / `useSessionStatus` / `TextShimmer` /
    彩虹流光依赖的 `data-chat-*` 与 CSS 后缀均未变；`ctx.remote.$mount` 与本仓库消费的
    `account/*` 也未变。图外 `dsh-client-web/lib/index.js` 两版逐字节相同，**种子模块表仍是
    同一张 11 项表**，6 个 bundle 的外部 `require()` 全在表内，无需 `dsh.client.external`。
  - **唯一变更的直接依赖 `dsh-api-remotes`**：格式化两版 `lib/client.js` 后，唯一语义增量
    是重新生成的 `TYPERT_REMOTE$32`（`@deepseek-ai/dsh-user-questions`）加入
    `userQuestions/watchTimeout`（流，结果 `{remainingMs:number}|{held:true}`）与
    `userQuestions/holdTimeout`（结果 boolean）的 loose/strict codec；旧方法只是随生成器
    重排。导出仍只有 `apply` / `inject`，apply 仍逐个 `await ctx.remote.$mount(...)` 并逆序
    disposer。`dsh-typert-registry` 对 strict codec 的要求未变，**`lib/typert.*` 无需重生成**。
  - **有 `lib/` 字节差异的其余上游包（本仓库均未消费、无需适配）**：in-scope 的 21 个是
    `dsh-app-cast`、`dsh-client-modules`、`dsh-client-ui-approval`、`-connectors`、
    `-settings-account`、`-settings-general`、`-sidebar`、`-user-questions`、
    `dsh-cordis-client-runner`、`dsh-cordis-host-runner`、`dsh-cua`、`dsh-cua-animations`、
    `dsh-cua-macos`、`dsh-cua-windows`、`dsh-exec-host`、`dsh-experimental-liveshare`、
    `dsh-timeline`、`dsh-tool-registry-native`、`dsh-user-questions`、
    `dsh-working-directory`、`dsh-working-directory-context`；加 `dsh-api-remotes` 共 22 个。
    其中 `connectors` / `timeline` / `settings-general` 只差内嵌版本号 `rc.2→rc.3`，
    `settings-account` 只差版本号，`sidebar` 只差版本号与内嵌 commit，`client-modules` 只差
    commit 哈希，`exec-host` 只差 daemon 注释版本号，`working-directory` 只差 JSDoc 注释，
    `cua-macos` / `cua-windows` 只改 native 二进制、元数据与类型声明；`dsh-cordis-*-runner`
    改的是自动生成的 API/slot 目录数据。
  - **上游真实行为增量（读到即按 rc.3 写法）**：
    - **限时提问与审批倒计时**：`dsh-user-questions` 的 `AskUserQuestionRequest` 现在
      `wait` 与 `timeoutMs`（安全整数 `1..2147483647`，否则 `BAD_TIMEOUT`）互斥；
      `ask()` 带超时时用 `AbortSignal.any` + `Promise.race` 竞争答案与截止，超时抛
      `ASK_TIMED_OUT`；新增仅观察的 `watchTimeout` 流与永久解除截止的 `holdTimeout`
      Remote（仅 live root agent）。`dsh-client-ui-user-questions` 用二者实现
      `QuestionCardSnapshot.autoReject`（`remainingMs` + `hold`）及自动拒绝倒计时；用户
      移动/聚焦/按键会尝试 hold，流失败仍按 Host 截止显示、不自行结算。
      `dsh-client-ui-approval` 的 `ApprovalCardInput` 新增可选 `rejectCountdown`，在同样
      三类交互时 `onClear`；`dsh-experimental-liveshare` 把两个新 Remote 标为 owner-only。
    - **CUA / app-cast / 动画**：`dsh-cua` 新增 `approvalTimeoutMs`（默认 `30000`，
      `false` 无限等待）、首次使用确认 `confirmFirstUse` 与持久化
      `firstUseDismissed`，`Config.enabled` / `offerSkill` 默认改为 `true`；超时分别报
      `APP_ACCESS_TIMED_OUT` / `SYSTEM_INPUT_APPROVAL_TIMED_OUT`，客户端把
      `autoReject` 映射到审批卡 `rejectCountdown` 并把 `FirstUseNotice` 注册到
      `conversation.composer`。`dsh-app-cast` 新增 `appCastOverlays` 服务（
      `register(source)`、keyed root 子槽 `app-cast.overlay`）与子窗口呈现合并；
      `dsh-cua-animations` 注册 key `cua-pointer` 并消费 animator 的 `cursor` 通知。
    - **目录与配置开关**：`dsh-cordis-host-runner` 的 API 目录新登记
      `appCastOverlays`、`watchTimeout` / `holdTimeout` 与相关类型；客户端目录新增
      `app-cast.overlay` 槽及 `FirstUseNotice` 占位。`dsh-working-directory-context` 新增
      `Config.required`（默认 `true`），scoped 且 `required:false` 时跳过注册校验并允许
      隐藏目录；`dsh-tool-registry-native` 新增 `Config.allow`，给出时包装 native root 的
      `get` / `getAll` 按允许名过滤。本仓库不消费上述服务、槽、配置或类型。
  - **实测验收（0.3.0-rc.3）**：见「DSH 桌面端（Electron）」§实测验收第 13 条（隔离
    `DSH_HOME` + `--from-default-profile web` 自建 profile，桌面端随包 CLI
    `dsh --version` = 0.3.0-rc.3，HTTP 探针 14/14、无头 Edge 浏览器探针 20/20；证据与可复跑
    探针在 `.agents/upgrade-030-rc3/verify/`）。
- **0.3.0-rc.3 → 0.3.0-rc.4 的 API 迁移**（本仓库已完成，历史基线）：
  逐包下载 npm tarball 比对：两版 BFS 依赖图各 **398 个包**（roots 34），无新增、无移出；
  取回并解包 380 个包（7 个框架包两版同为 `alpha.4` 未重取，11 个平台可选二进制包
  `libreoffice-kit*` / `node-addon-system*` 未取、本仓库不依赖；图外 4 个叶子包
  `dsh-client-web` / `dsh-typert-generator` / `dsh-deepseek-account` /
  `dsh-api-terminal-controller` 单独核对）。原始证据在 `.agents/upgrade-030-rc4/diffs/`
  （`_fetch.mjs` / `_hash.mjs` / `_extra.mjs` / `_api.mjs` / `_dom.mjs` / `_src.mjs`，
  gitignored，可复跑；`evidence.json`、`all-packages-summary.tsv`、402 个 diff（绝大多数是
  各包 `package.json` 的版本号，源码 diff 仅 2 个包））。
  结论：**同一 0.3.0 元组内的依赖基线升级，本仓库消费面兼容、无需源码适配**（仅
  `packages/dsh-client-ui-token-crit/src/client/index.ts` 的文件头注释同步版本号）；
  上游有未消费的行为增量（见下）。`pnpm typecheck` / `pnpm build` /
  `pnpm -r pack --dry-run` 在 rc.4 下直接通过。
  - **依赖整体升 rc.4**：7 个包的 peer/deps 改 `^0.3.0-rc.4`（root devDeps 与 balance 的
    `dsh-settings` 精确 `0.3.0-rc.4`），bundle `engines.dsh` 改
    `>=0.3.0-rc.4 <0.4.0`，`scripts/install-profile.mjs` 的 `MIN_DSH_VERSION` 改
    `0.3.0-rc.4`；`WIDGET-DEVELOPMENT.md` 的 peer 示例同步。`pnpm-workspace.yaml` 白名单
    仍是 **98 条**（92 条 rc.4 DSH + 6 条框架，安装未增删条目）。删 `pnpm-lock.yaml` +
    `node_modules/` fresh resolve 后 `pnpm peers check` = `No peer dependency issues found`，
    lockfile 只有 `0.3.0-rc.4` 的 DSH 解析、无旧 rc 残留。框架依赖在 package.json 中仍写
    semver range、不随 upstream `alpha.4`；fresh resolve 与上一轮同一版本线：
    `cordis 4.2.1` / `cordis-plugin-{group,include,loader} 1.2.1` / `cosmokit 1.10.1` /
    `schemastery 3.20.1`，`zod` 只解析出精确 `4.6.6`，客户端 `react` 为 `19.3.1`。
    （rc.3 工作区改动此前未提交，本轮在其上继续并保留。）
  - **in-scope 364 个包里 9 个 `lib/` 有字节差异，但都不在本仓库消费面上**：
    `dsh-client-ui-tool`、`dsh-tool-bash` 是真实行为增量（见下）；其余 7 个只差内嵌版本号
    或 commit 哈希——`dsh-client-modules/lib/index.js` 的 commit `"4dc8703"` → `"63fc956"`；
    `dsh-client-ui-connectors` / `-settings-account` / `-settings-general` / `-sidebar` /
    `dsh-timeline` 仅 `0.3.0-rc.3` → `rc.4`（`sidebar` 另含 commit 后缀），
    `dsh-exec-host/lib/daemon.js` 仅头部版本注释。规范化替换版本/commit 后与 rc.4 逐字节相等。
    其余 343 个 lib 相同的 in-scope 包，有差异的文件只有 `package.json`（把 `rc.3` 全部换成
    `rc.4` 后两版逐字节相等）；`dsh-cua-windows` 的 `lib/` 不变，但 `native/bin/win-x64`
    下 12 个原生二进制（`dsh-cua-windows.exe`、`CuaProtocol.dll/.pdb`、`Json*.dll`、
    `Microsoft.WindowsAPICodePack*.dll`）及 `cua-helper.json` 哈希随构建更新，清单结构化
    比较只差 `version` / `commit` / `sha256` / `buildKey` / `files.*`，本仓库不消费。
    `dsh` 主包、`dsh-base` / `dsh-web-app`、24 个 repo-root 包与图外 4 个叶子包的 `lib/`
    全部相同（图外叶子有差异的文件同样只有 `package.json`）。
  - **Host / wire 与客户端消费面逐字节兼容**：manifest 直接声明的 `@deepseek-ai/*` 共 28 个
    = 24 个 `lib/` 逐字节相同（`dsh-api-{job,remotes,session,workspace}-controller`、
    `dsh-client-locale`、`dsh-client-store`、`dsh-client-ui-{chat,conversation,layout,
    plugin-manager,primitives,renderer,session,session-panel,session-status,slots,workspace}`、
    `dsh-credentials`、`dsh-host-webserver`、`dsh-session`、`dsh-session-projection`、
    `dsh-settings`、`dsh-token-meter`、`dsh-typert-protocol`）+ 4 个框架包（两版同 alpha.4）；
    没有 lib 变化的直接依赖。`shell.overlay` / `shell.bottom` / `widgets.config` /
    `plugins.tab` / `plugins.row.config` / `PluginConfigViewProps` /
    `conversation.input.left|right` / `useSessions` / `useSessionStatus` / `TextShimmer` /
    彩虹流光依赖的 `data-chat-*` 与 CSS 类后缀计数均未变（`ui-chat` / `ui-conversation` /
    `ui-primitives` / `ui-layout` 的 `lib/client.js` 两版逐字节相同）；导出符号差分
    `changed symbols: 0`，`ctx.remote.$mount` 与本仓库消费的 `account/*` 语义未变。
    `dsh-client-web/lib/index.js` 两版逐字节相同、**种子模块表仍是同一张 11 项表**，
    6 个 bundle 的外部 `require()` 全在表内，**无需** `dsh.client.external`。
    `dsh-typert-protocol` / `-registry` 无变化，**`lib/typert.*` 无需重生成**。
  - **上游真实行为增量（读到即按 rc.4 写法；本仓库不消费、无需适配）**：
    - **`dsh-tool-bash`：执行/回放接受省略 `description`**。`BashToolArgs.description` 从
      `string` 改为可选 `string`；`validateCommandArgs` 只在 `args.description?.trim().length
      === 0`（显式空串/纯空白）时报 `invalid description: expected a non-empty string`，省略时
      不再 `.trim()` 崩溃；`presentBashCall` 对后台调用仅在 description 存在时给 `content`，
      前台仅在存在时给 `description`。工具的 `defineTool` 声明去掉 `description` 的
      `required`，随后又用 `{ ...tool.parameters, required: ['description', 'command'] }`
      保留**模型侧**必填——标签仍要求模型提供，只是执行/回放容忍缺失。本仓库不 import/不声明
      该包，会话监控只读 `tool/call` / `tool/result` 事件、用 `z.string()` 容错，不受影响。
    - **`dsh-client-ui-tool`：终端卡片模型按 `description` 与记录的 `cwd` 区分 shell**。
      `shellCall(name, args)` 改为 `shellCall(block: ToolCallBlock, { name, args }:
      ParsedToolCall)`，先校验 `description`：`undefined` 放行，非字符串或 `trim()` 为空返回
      `null`。`description === undefined` 时不再一律 `persistent: true`：只有
      `name === 'bash' && 'kind' in block && recordedAbsolutePath(block.meta, 'cwd') !== undefined`
      的一次性 Bash 记录（仅此类有 cwd）走一次性返回（带 workdir/background）；其余（含仅有
      命令、结果尚未识别出的可能是持久 shell 的记录）返回 `{ kind: 'shell', command,
      description, workdir: undefined, persistent: true, background: false }`。所有调用点
      （`isBackgroundShellCall` / `isSettledPersistentShellCall` / `isSpilledShellCall` /
      `terminalCardModel`）改传 `(block, parsed)`。这是上游 UI 行为增量，本仓库不 import/
      不声明 `dsh-client-ui-tool`；彩虹流光只按聊天行 CSS 类后缀上色，DOM 未变，不受影响。
  - **实测验收（0.3.0-rc.4）**：见「DSH 桌面端（Electron）」§实测验收第 14 条（隔离
    `DSH_HOME` + `--from-default-profile web` 自建 profile，桌面端随包 CLI
    `dsh --version` = 0.3.0-rc.4，HTTP 探针 14/14、无头 Edge 浏览器探针 20/20；证据与可复跑
    探针在 `.agents/upgrade-030-rc4/verify/`）。
- **0.3.0-rc.4 → 0.4.0-rc.1 的 API 迁移**（本仓库已完成，**当前基线**）：
  跨 minor 元组升级（0.3.0 → 0.4.0）。本机访问 registry.npmjs.org 时 `latest`/`next` 一度仍报
  0.3.0-rc.4，registry.npmmirror.com 与桌面端随包运行时（`D:\DeepSeek Harness`，CLI
  `dsh --version` = 0.4.0-rc.1）已是 0.4.0-rc.1；fresh resolve 用
  `pnpm install --registry=https://registry.npmmirror.com`（pnpm 11.7 不读
  `npm_config_registry`，首次直接跑会回落到 npmjs 并报 `ERR_PNPM_META_FETCH_FAIL`）。
  **依赖与版本**：仓库 lockfile 的 `@deepseek-ai/*` 包 **86 → 87**，唯一新增
  `@deepseek-ai/dsh-session-search@0.4.0-rc.1`（被 `dsh-api-session-controller` 以 peer 引入）；
  `pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude` **98 → 99 条**（93 条 rc.1 DSH + 6 条框架，
  新增 `dsh-session-search@0.4.0-rc.1`）；删 lockfile + `node_modules` fresh resolve 后
  `pnpm peers check` = `No peer dependency issues found`，`zod` 仍 dedupe 到精确 `4.6.6`，
  `react` 为 `19.3.1`。框架按 desktop runtime 的声明整体推进：
  `cordis 4.2.1 → 4.3.0`、`cordis-plugin-{group,include,loader} 1.2.1 → 1.3.0`、
  `cosmokit 1.10.1 → 1.11.0`、`schemastery 3.20.1 → 3.21.0`；package.json 保持 semver range
  （`^4.3.0` / `^1.3.0` / `^1.11.0` / `^3.21.0`）。root `typescript` specifier 由 `^5.5.0` 提到
  `^5.9.3`：`^5.5.0` 在 mirror 元数据下 fresh resolve 出 5.5.2（旧 lockfile 实为 5.9.3），而
  `packages/dsh-balance/tsconfig.build.json` 使用 TS 5.7+ 的 `rewriteRelativeImportExtensions`，
  `pnpm build` 内嵌 tsc 报 TS5096/TS5023；提到 `^5.9.3` 后解析回 5.9.3、build 通过。
  **本仓库源码适配（三处）**：
  - **`dsh-client-ui-chat` 删除 `ChatSnapshot.legacy`**：旧的兼容投影 `legacy.partial`
    （运行时 assistant 的流式 blocks）与 `legacy.runningCalls`（未 settle 的 root tool calls）
    在 0.4.0-rc.1 一并移除（builder 的 `LegacySliceBuilder` 与 `StatsPills` 的旧字段消费删除）。
    新 `ChatSnapshot` 为键控节点树：可见节点顺序 `order`、`nodes.get(key)`/`nodes.values()`、
    `locations`、`navigation`、`timeline`。彩虹流光新增 `src/client/chat-activity.ts`：
    `streamingTextLength(snapshot)` 取可见且 `status === 'running'` 的 `assistant-step` 节点（按
    `anchorSeq` 取最新者）的 blocks 文本长度之和；`runningToolCallCount(snapshot)` 数可见的
    `tool-call` 根节点中 `!( 'kind' in root )` 的运行中调用（与旧 `legacy.runningCalls` 同一集合，
    不含 `subCalls`）。两者是 type-only 解析、返回原始 number 的 `useChat` 选择器，不新增运行时
    import（bundle 外部 `require` 不变，仍不 `require` ui-chat）。`RainbowFlowGlow` 改用这两个
    选择器 + ref 供 rAF 采样，流式文本增长 / 工具数驱动的呼吸速率与冷色调语义不变。
  - **cordis 4.3.0 关联服务键改用 `:`**（`v0.4.0-alpha.1` 的 `cordis-associate-colon` 指南）：
    `remote.<namespace>` → `remote:<namespace>`、`uiSession.<name>` → `uiSession:<name>`、
    `connection.authentication` → `connection:authentication`；本轮 cordis 仍对 `.` 做静默
    normalize（临时兼容，后续会删），必须现在迁移。`packages/dsh-balance/src/client/index.ts`
    的 `ctx.get('remote.balance')`、`ctx.get('remote.account')`、`ctx.inject(['remote.account'])`
    改为 `remote:balance` / `remote:account`（`account-balance.ts` 注释同步）；属性读取
    `ctx.remote.balance` / `ctx.remote.account` 保持点号不变。同批 `ctx.on()` / `ctx.once()` 不再
    接受 boolean `prepend` 简写（改传 `{ prepend: true }`），本仓库没有用到；`inject` / `ctx.inject`
    的其他键（`remote`、`slots`、`sessions`、`locale`、`settings`、`jobs`、`workspaces`、`webServer`、
    `sessionProjections`、`lifetime` 等）都不受影响。
  - **balance 单包 build 的隐式 any**：`src/runtime.ts` 的
    `llm.listConfigurableProviders().find((entry) => ...)` 在 root `pnpm typecheck` 下因
    Context 里有 `llm` 类型而通过，但 `tsconfig.build.json` 单独 emit balance 时 0.4.0 的
    `dsh-llm` 类型不再经其他依赖传递进来，`ctx.get('llm')` 退化成 any → TS7006。回调参数显式标注
    `(entry: { provider: string; displayName?: string })`，保持既有 duck-typing 与运行行为。
  **上游指南与消费面逐项核对**（旧 rc.4 用 `git worktree` + `pnpm install --offline` 从本地
  store 物化，新 rc.1 为 fresh install；脚本/JSON 在 gitignored
  `.agents/upgrade-040-rc1/diffs/`：`diff-graph.mjs`、`diff-detail.mjs`、`graph-detail.json`、
  `dom-check.mjs`、`show.mjs`；upgrade-guide 从 `app.asar/dsh/node_modules/@deepseek-ai/dsh/docs`
  复制到 `.agents/upgrade-040-rc1/upgrade-guide-040/`）：
  - **0.4.0-rc.1 tarball 的指南目录只到 `v0.4.0-alpha.3`**（即 alpha.3 → 下一版的指南，
    没有 rc.1 自己的指南）。本仓库范围逐项读过 `v0.3.0-rc.4`（13 条）、`v0.4.0-alpha.1`（12 条）、
    `v0.4.0-alpha.2`（15 条）、`v0.4.0-alpha.3`（1 条，共 41 条）：只有 `cordis-associate-colon` 需要适配；
    `cordis-event-options`（boolean prepend）未用；`session-directory-readers`
    （`/client/directories` 删除、`ISession.workingDirectory()` 等）本仓库不读（balance 的
    `modelDirectories()` 是可选 `ui-model-selection` 服务，不是会话目录入口）；
    `transcript-width-variables`（`--dsh-chat-content-width` / `--dsh-composer-card-max-width`）
    本仓库 CSS 未引用；`client-commands` / `input-trigger`（自定义 Web composition）、
    `explicit-hostid-workspace-files`、`job-registry-detach`、`subagent-results`、
    `agent-loop-create`、`llm-type-map-declarations`、`workspace-identity-by-id` 等均不触达本仓库。
  - **会话 / 工作区栈**：`dsh-api-session-controller` 的 `ISessions.search` 删除，改
    `searchStream(request, signal): AsyncIterable<SessionSearchFrame>`；`fork` 选项删
    `origin: 'side'`；`SessionSnapshot` 新增可选 `cwd?`；`ISession` 新增 `workingDirectory()` /
    `executionWorkingDirectory()` / `resumeQueue()`（`v0.3.0-rc.4` 的 `session-directory-readers`
    指南）；`SessionSummary` 仍带 `retainedBy`、`SessionListState.byId` 仍为
    `Record<SessionId, SessionSummary>`，`currentSessionId()` 的 `retainedBy.mainView` 读法不变
    （实测打开会话后监控行 current 标记与 token-crit 底栏的正常显示依赖它）。`dsh-workspace`
    存储域升 v3（Workspace 拥有 `defaultEnvironmentId` 与 `environments`，旧版本拒绝打开 v3 文件及
    含 `environment/change` 的会话日志；`Workspace.path` / `status()` 删除），
    `dsh-api-workspace-controller` / `ui-workspace` 随之新增 `environments` / `unavailableDirectories` /
    `checkResources`、`workspace.edit` / `ctx.uiWorkspace.editProject` /
    `conversation.session.panel.environment.row` 等；`WorkspaceSource`（`getSnapshot`/`subscribe`）
    与 `UiWorkspace.openSession(target)` 签名未变，本仓库归档桥（`ctx.workspaces.list`）与跳转
    不受影响。
  - **Jobs**：`dsh-api-job-controller` 的 `job.list` roster 现在排除已附加的前台任务直到 detach
    提升（`rows.ts` 过滤 `job.attached`，订阅也忽略附加任务的 lifecycle 事件）；`inject` 键由
    `remote.job` 改 `remote:job`（该包内部实现）；本仓库 `jobs-bridge.ts` 继续用
    `ctx.jobs.state` / `watchRows(id)`，API 与类型兼容。`dsh-api-workspace-controller` /
    `dsh-api-job-controller` 的变更只涉及各自内部生成物与新增方法。
  - **Plugin manager / 会话面板**：`dsh-client-ui-plugin-manager` 改版较大（My Plugins 工作区、
    统一插件详情页、`plugins.section.detail` / `plugins.detail.shell` / `plugins.item.preview` /
    `plugins.bundle.settings` 等新槽，旧 `FailureNotice` / `header-scroll` 删除）；本仓库使用的
    `plugins.tab`、`plugins.row.config`、`PluginConfigViewProps`（`view: 'summary' | 'page'`，
    `form?: ConfigPageForm`）以及 `plugins.item` 都保持不变（`slot-contract.d.ts` 对比）。
    `dsh-client-ui-session-panel` 新增 project/environment 行（`ProjectRow` 重写、
    `ProjectEnvironmentRow` 新文件），`conversation.session.panel.section` 槽与 `SessionPanelSection`
    契约未变；实测打开会话后 token-crit 的 `token-crit-usage` 分栏仍在 DOM 中（累计用量、
    上下文占用、缓存命中三行）。
  - **DOM / CSS 契约**：彩虹流光依赖的 `data-chat-flow`、`data-chat-flow-kind`、
    `data-chat-group-key`、`data-chat-turn`、`data-chat-motion`、`data-turn-process`、
    `data-shimmer`、`data-slot` 仍存在；计数有变化（ui-chat 新增 `data-command-input`、
    `data-question-reply`、`data-running`、`data-chat-empty`、`data-slot-item`、`data-turn-card`、
    `data-action-card`、`data-plan-artifacts`、`data-after-changes`；ui-conversation 删
    `data-conversation-composer-overlay`、`data-slot-factory-children` 并减少 `data-slot`；
    ui-primitives 新增 `data-message-bubble`、`data-dsh-pointer-focus`、`data-flush-start` 等）；
    `_title` / `_summary` / `_leading` / `_chevron` / `_durationNumber` / `_fileLink` / `_primary`
    后缀计数在 ui-chat / ui-conversation / ui-primitives 中与 rc.4 相同。`ui-chat` 的
    `TextShimmer` / `data-shimmer`、`conversation.input.left|right` 槽与 props（`useSession` /
    `useChat`）仍可用；实测打开种子会话后 `data-rf-tool-cat=274` / `data-rf-group-cat=5` /
    `data-rf-turn-cat=1`，`data-rf-latest` / `data-rf-latest-fold` 归 0，控制台零真实 error /
    pageerror。
  - **Host / wire**：`dsh-host-webserver` 仅把 `IndexInjection` / `IndexInjectionPlacement` 类型
    从 `injections.ts` 挪到新 `types.ts`（`register()` 行为与 `WebRoute | WebResourceRoute` 未变）；
    `dsh-settings`、`dsh-credentials`、`dsh-client-store`、`dsh-client-ui-renderer`、
    `dsh-client-ui-session`（仅注释）、`dsh-client-ui-slots` 无运行时变化；`dsh-session-projection`
    仅注释/文档整理（`ProjectionDefinition` + `stateVersion` 未变，`turn-end-projection.ts` 无需
    bump）；`dsh-session` / `dsh-token-meter` 的运行时变化不在本仓库消费的 event payload /
    projection 读取面上（`turn/end`、`tool/call`、`tool/result`、`tokenUsage` 读取照常）；
    `dsh-typert-protocol` / `dsh-typert-registry` 运行时无变化，strict codec 仍要求 `create()`
    惰性工厂，**`lib/typert.*` 无需重生成**（实测 `/api/balance/query`、`/api/balance/list` 正常
    应答）；`dsh-api-remotes` 的转发事件表仅新增 `auxiliary-model/changed`，`ctx.remote.$mount`
    与 `account/getBalance` 等语义未变（实测 `/api/account/getBalance` 有请求返回）；6 个 bundle
    的外部 `require()` 仍只有 react / react/jsx-runtime / dsh-client-store / dsh-client-ui-slots /
    dsh-client-ui-primitives，浏览器实测 6 个 bundle 全部激活。
  - **实测验收（0.4.0-rc.1）**：见「DSH 桌面端（Electron）」§实测验收第 15 条（隔离 `DSH_HOME` +
    `--from-default-profile web` 自建 profile，桌面端随包 CLI `dsh --version` = 0.4.0-rc.1，
    HTTP 探针 14/14、无头 Edge 浏览器探针 20/20；证据与可复跑探针在
    `.agents/upgrade-040-rc1/verify/`）。
- **0.3.0 新能力的采用（本仓库已做）**：
  - **Token 暴击接入官方会话面板**：`client-ui-token-crit` 注册静态分栏
    `conversation.session.panel.section`（id `token-crit-usage`，order 110 →
    `SessionPanelSection`），由官方面板托管框架、标题、折叠与排序，只在 Chat 视图的
    会话面板里显示。三行数据全部来自既有响应式投影：累计用量（四桶之和）、上下文占用
    （`projectedTokens` 只要存在就优先——包括压缩后合法出现的 0——仅在字段缺失时回退
    `pressureTokens`；除以 `contextWindow`，80% 警示 / 95% 危急，配 `role="progressbar"`
    与 4px 进度条）、缓存命中率（`cacheRead / (uncachedInput + cacheRead + cacheWrite)`，
    提示词输入为 0 时不显示；不完全命中禁止四舍五入成 `100%`，接近满命中时保留必要小数）。
    `panel-metrics.ts` 收拢非负/有限值清洗、阈值和百分比格式；`locales.ts` 用官方
    `ctx.locale` 自有 NS `token-crit-panel`（zh/en），新增 peer：`dsh-client-locale`、
    `dsh-client-ui-primitives`、`dsh-client-ui-session-panel`（版本随全仓统一升到 rc.3，
    `minimumReleaseAgeExclude` 同步补 session-panel）。`TokenCritSectionVisibility`
    观察 `shell.overlay` 台账，仅 widget-manager 的负优先级关闭影子会让分栏返回 null
    （官方随即将标题隐藏且不占高度），card-container 的停靠影子不影响；没有
    `tokenUsage` 投影时同样返回 null。投影存在但四桶全零是合法数据：标题与
    「累计用量 0 tok」照常显示；上下文估算为 0 时显示 `0%` 与空进度条，仅缺失或非法
    估算才隐藏该行。原有浮窗、卡片、底栏注册未改。
  - **本次验收（0.3.0-rc.2，隔离 `DSH_HOME` + 已有 `widgettest` profile）**：
    `pnpm typecheck`、`pnpm build`、纯函数/可见性/构建产物断言通过；`.agents/verify-panel.mjs`
    全过。真实无头 Edge（Playwright）端到端 `verify.mjs` **50/50**：中文浅色与深色、
    切 English 再回中文，官方会话面板内三行原生行与数值、tooltip、可访问进度条、
    布局无裁切；在 Plugins → Widgets 停用后浮窗与分栏标题/行一起消失，重新启用恢复；
    停靠卡片容器后浮窗隐藏而分栏保留；无 pageerror、无非预期 console error / HTTP 失败。
    截图与证据在 gitignored `.agents/panel-ui/evidence/verify/`。同批调研的其他 0.3.0
    机会（插件详情文档、`plugins.item.control`、session-monitor 复用官方状态/活动）
    本次未采用，避免与官方已有后台任务/子代理活动重复。
- **0.2.1 新能力的采用（本仓库已做）**：
  - **插件展示元数据**：7 个包都补了 `icon.svg` + `locale/{en,zh}.json`
    （`meta.title` / `meta.description`），`exports` 增加 `./locale/en.json` 与
    `./locale/zh.json`，`files` 带上图标与语言文件；bundle 另加 `homepage` / `keywords`
    （插件市场卡片读 `homepage`）。0.2.1 的 Plugins 页、bundle 详情页与插件市场优先读这些
    字段——实测 bundle 详情页显示中文标题/描述、6 个组件的本地化标题与描述、7 个图标。
    新增包/挂件按 WIDGET-DEVELOPMENT.md §1.3 补，否则回退成裸包名 + 英文描述 + 默认插画。
  - **裸 `/_dsh/*` 路由的认证门禁**：0.2.1 的公开部署（反向代理 / TLS / `--trusted-host` /
    `--public-url`）只认证 `/api`、index 与 `/connect`；插件用 `webServer.register` 注册的
    裸路由不在栅栏内，反代转发后匿名可读会话标题/inbox、可改设置。0.2.1 时代是 handler
    前置的 `rejectRouteRequest()`，**0.3.0 起改成路由级策略**（见「0.2.2-rc.5 → 0.3.0-rc.1
    的 API 迁移」）：两份逐字节相同的 `src/route-trust.ts`（build.mjs 断言同步）只导出
    `routeAuth(request): 'anonymous' | 'required'`，由 `webServer.register({ …, auth: routeAuth })`
    交给壳的 `authorize()` + `webserver/authorize` bail（`ctx.connection.admit`）：loopback
    Host 且无 `Forwarded` / `X-Forwarded-*` / `X-Real-IP` 转发头 → `anonymous`（本地壳 /
    Tauri 挂件页 / 开发探针），其余 `required` 由壳判定（不可信 Host/Origin 403、未认证
    401、带浏览器 session cookie 200）。实测：loopback 200、loopback + `X-Forwarded-For`
    401、不受信 `Host: example.com` 403。新增 Host 路由必须照此声明策略
    （WIDGET-DEVELOPMENT.md §2.8）。
  - **后台任务可见性（0.2.1 持久 job 事件）**：`session-monitor` 的 Host 半折叠
    `job/registered` / `job/settled`（按 `jobId` 配对）：`/sessions` 快照行新增
    `jobs { running, failed }`（`failed` 只算**当前轮**内结算的失败，旧轮失败只留在
    inbox），桌面挂件页显示「后×N / 失败 M」chip 与「N 个后台任务执行中」进度行；
    非子代理会话的**失败**任务写入 inbox 新 kind `job-failed`（p0，桌面 inbox 可见），
    id 用 `session:job-failed:<jobId>` 幂等。settlement 缺失（producer 未结算）按
    running 处理——jobs README 的 settlement 不保证对 teardown 成立。浏览器半的
    「后×N」badge 仍来自 `ctx.jobs` 实时流，不重复。
  - **会话工作目录（0.2.1 `workingDirectory` 投影 + `working-directory/change`）**：
    `/sessions` 行新增 `cwd`（header 原始项目为底、最新 `cd` 覆盖）；桌面挂件页显示
    `📁 <basename>` chip（tooltip 全路径）；浏览器挂件行从 `row.projectionValues.
    workingDirectory`（wire 投影，与 `goal` 同路径）读同一个 chip，不新增 Host 轮询。
    **位置：会话标题行最右端**（标题行 = 标题 + chip；桌面挂件页与 Web 浮窗同一位置）。
    Web 浮窗的标题行因此只留「标题 `flex: 1 1 auto`（撑满、过长省略）+ chip `flex: none`
    （始终靠右）」，**活动时间移到第二行**、作为徽标条（`.metaStrip`）的兄弟节点排在
    状态之前：`.metaStrip` 溢出时会跑马灯平移，时间若在条内会被推走；移到条外既保住
    时间，也让标题不必与时间抢宽度。chip 不再进徽标条（同理会被推走）。
  - **这一批的验收**：`desktop-snapshot` 的折叠用 Node 24 类型擦除直接 import 真模块、
    喂 fake session 事件流断言（`cd` 覆盖 / header 回退 / 当前轮失败计数 / 旧轮失败
    排除 / running 计数）→ PASS；`NotificationStore` 单测 `job-failed` push → schema
    → load 往返 → PASS；隔离实例实测浏览器挂件行 chip（title `F:\dsh-balance-plugin`）、
    `/sessions` 行带 `cwd`、桌面挂件页渲染 `📁 dsh-balance-plugin` chip（打开已复制会话
    并 POST `{desktopMonitor:true,timeWindowMin:0}` 后）；控制台仅一个无害的
    `/favicon.ico` 404（页面只声明 favicon.svg）。
  - **Plugins 页一体化（0.2.1 新槽）**：widget-manager 注册 `plugins.tab`
    （id `widgets`，order 50）为官方 Plugins 页贡献「小组件」tab：复用同一个
    `WidgetManagerController` 列表（启用/停用/移出容器），顶部「查看 DSH 小组件集」
    经 tab owner props 的 `openPackage()` 深链到 bundle 详情页；每行还有「配置」与
    「安装指引」入口（前者打开 `widgets.config` 弹窗，未安装的挂件给出装包命令）。
    **小组件管理只存在于这个 tab**：`settings.section` 注册（id `widgets`）已删除，
    设置里没有任何小组件管理入口；`widgets.config` 子槽由这条 `plugins.tab` 注册**声明**
    （它是唯一声明者，一个 slot 只能有一个声明者）。card-container 与 rainbow-flow 补了
    `plugins.row.config`
    （key `<bundle package>#<row id>`，`view: 'summary' | 'page'` 复用各自设置面板），
    bundle 详情页的对应行因此能打开配置页；token-crit 的设置是浮窗内嵌面板、没有独立
    面板，故暂不提供 row config。三个包各新增 **type-only peer**
    `@deepseek-ai/dsh-client-ui-plugin-manager`（**不进 `dsh.client.inject`**——页面由
    harness 的 plugin-manager 行提供，缺席时 `ctx.slots.inject` 自动跳过）。
  - **本批验收**：Plugins 页出现「已安装 / 小组件」两个 tab，tab 列出 5 个挂件 +
    启用状态 + 停用按钮 + 深链按钮；点击深链落到 bundle 详情页；点 `卡片容器` 行进入
    配置页（列数/清空停靠/重置设置可见）、点 `彩虹流光` 行进入配置页（透明度/速度/
    思考冷色调/命令上色/每类颜色可见）；控制台零 error。
  - **官方 DeepSeek 账号余额**（0.2.1 `account` Remote）：balance 看板每轮刷新经
    `ctx.get('remote:account').getBalance({ version, locale, timezoneOffsetSeconds })`
    读取已登录 Platform 账号的充值 + 赠送钱包，按币种折算成合成行（`total = 充值 + 赠送`，
    `toppedUp` / `granted` 保留拆分，金额按官方展示规则取两位小数）。**可见面**：单账户
    视图在 provider 余额下方显示「DeepSeek 账号」一行；多账户视图追加独立行；收起胶囊在
    provider 无可用余额时回退显示官方钱包；卡片容器卡片同样回退。不依赖会话或模型选择，
    「无会话」「未选择模型」两态也显示。未登录（Host 返回 null）、读取抛错、或壳没有
    account 插件时都是 0 行，绝不影响厂商列表。`account` 命名空间异步安装，故 `apply`
    里用 `ctx.inject(['remote:account'], …)` 唤醒一次立即刷新，之后随 30s 轮询；无
    type-only peer（结构类型自持），未登录时只读本地凭据、不发网络请求。widget 对
    `vendor === 'deepseek-account'` 的行用 locale key `accountVendor` 本地化显示名。
    **模型路由联动**：单账户主余额始终跟随当前会话所选模型的路由（`ctx.modelDirectories`
    订阅 + 30s 轮询）；当路由是官方账号路由 **`deepseek-account`**（harness 官方账号
    模型的 provider 名，Host 余额表里没有对应的厂商绑定、原本会显示「未绑定」）时，
    `accountRouteResult()` 把首条钱包投影成单账户结果，标题显示「DeepSeek 账号」；
    切回厂商路由（如 `deepseek-official`）则主余额恢复为该厂商余额，钱包行退为下方
    补充行。多账户视图在该路由下把官方行标记为「当前」。
  - **本批验收**：`account-balance` 纯映射单测（CNY/USD 折算与拆分、坏账本丢弃、
    null/failed/空钱包 → 0 行、metadata 形状、`accountRouteResult` 只认
    `deepseek-account` 且无钱包/其他路由返回 undefined）→ PASS；隔离实例临时 debug 追踪
    确认 `remote:account` present、`ctx.inject` 唤醒触发 refresh、`getBalance` 返回
    `{ ok: true, value: null }`（未登录）、多账户视图无合成行、控制台零 error；追踪日志
    已移除，最终构建产物不含 `balance-debug`。**模型路由切换实测**（隔离实例 + 临时复制
    的本机官方账号凭据，事后已还原）：把会话模型投影临时 patch 成
    `deepseek-account/deepseek-flash` 时，默认单账户视图主余额显示「DeepSeek 账号 67.x
    CNY」（不再「未绑定」）；patch 成 `deepseek-official/deepseek-chat` 后主余额变回
    「DeepSeek 67.x CNY」，官方钱包行退为下方补充行，多账户视图列表随之切换。
  - **底部状态栏（0.2.1 `shell.bottom`）**：token-crit 注册 root 作用域 single 槽
    `shell.bottom`（**`priority: 1`**）→ `BottomMeter`：窗口底部通栏显示当前会话的
    词元总量与输入/缓存/输出拆分，数据仍走 `tokenUsage` 投影（无 RPC/轮询）。默认
    **关**（徽标 ⚙ 设置面板「底部状态栏」开关，持久化 `dsh.tcrit.settings` 的
    `bottomBar`），关闭或无当前会话时渲染 `null`（槽空 = 不占高度）；徽标与底栏不共享
    React 树，通过 `settings.ts` 的共享存储键 + `dsh.tcrit.settings-change` 窗口事件
    （外加跨标签 `storage`）同步。**priority 必须是 1**：single 槽里官方实验性
    inspector 以默认 0 占同一 cell，同 priority 二次注册会抛错；1 让 inspector 在时
    遮蔽本栏。实测：面板勾选后 `[data-shell-bottom]` 高度 0→**26px**、文案
    「词元 3.1M 输入 3.1M · 缓存 3M · 输出 44.5K」，取消勾选回到 0，控制台零 error
    （仅既有 `/favicon.ico` 404）。
  - **会话格式诊断（0.2.1 `formatStatus`）**：浏览器挂件行读
    `SessionSummary.formatStatus`，桌面挂件页读快照行的 `formatStatus`（cold 行来自
    `SessionPersistenceSnapshot.formatStatus`）——`migration-required` 时行尾显示琥珀色
    「格式待迁移」chip（tooltip「打开一次后自动完成」）；缺省（`current`/无字段/attached
    行）不渲染。桌面页在 cold 行上显示该 chip，attached 行已加载即当前格式故不需要。
  - **冷会话列表修复（0.2.1 持久化 API 形状变更）**：`sessionPersistence.list()` 从
    header 数组改为 `{ header, formatStatus, sizeBytes, … }` 快照，body 读取从服务级
    `readFrom(id, 0)` 改为 `open(id, 'read').read(0)` 句柄。旧的松散形状假设让桌面挂件页
    的冷会话行**长期静默为空**（只显示已 attach 的会话）。现 `looseMeta()` 兼容两种 list
    形状、`readColdEvents()` 兼容两种 body 读取（句柄必 `close`）、blank 探针优先用
    `sizeBytes`；实测默认启动 `GET /_dsh/session-monitor/sessions` 立即返回 2 条 cold
    行（title/cwd/`formatStatus:"current"`，修复前为 `[]`），桌面挂件页渲染出冷行与
    `📁` chip、控制台零 error（仅既有 favicon 404）。
  - **最终全量回归（2026-10-17，隔离实例重启后一次跑完）**：6 条 Host 路由全 200
    （含 `/widget` 与 `/balance/settings`）；路由门禁 loopback 200 / forged `Host`
    403 / forged `Origin` 403；主界面 3 个 `[data-widget-id]` + 卡片容器 + 彩虹流光
    `data-rf-sweep="on"`；会话监控行渲染 cwd chip；token-crit 底栏面板开关
    0→26→0px；Plugins 页「小组件」tab 列出 5 挂件、深链到 bundle 详情页、卡片容器行
    配置页可见（列数/清空停靠）；桌面挂件页冷行 + cwd chip 正常；控制台仅既有
    `/favicon.ico` 404。`pnpm -r pack` 后逐个核对 tarball：7 个包均含 package.json /
    README 双语对 + i18n yaml / icon.svg / locale 双语 / lib 产物（balance 另含
    `lib/types` 与 `lib/typert.*`，bundle 含 `cordis.patch.yml`），无缺件。
- **本机 dsh 必须 ≥ 0.3.0-rc.4**：浏览器端 bundle 的 `require()` 只认两种来源——壳的**种子
  模块表**（staticModules，写在 `packages/client/web/src/seed.ts` 里）和引导图里的插件行。
  0.3.0-rc.4 的种子表与 rc.3、rc.2、rc.1、0.2.1/0.2.2 历代那张**逐项相同**（`PLATFORM_MODULES`
  仍是 11 项；`dsh-client-web/lib/index.js` rc.4 与 rc.3 逐字节相同，6 个 bundle 的外部 `require()`
  全部命中；rc.2 相对 rc.1 变的只是 `getStaticModules()` 的返回类型改为
  `readonly DshClientModuleManifest[]` 与新增 `STATIC_MODULE_MANIFEST_EXPORT`）
  = 0.2.1 那张（0.1.7/0.2.0 那张 + `zod` + `@tanstack/react-virtual`）：
  `react` / `react/jsx-runtime` / `react-dom` /
  `react-dom/client` / `@deepseek-ai/cordis` / `@deepseek-ai/dsh-client-store`
  / `@deepseek-ai/dsh-client-ui-slots` / `@deepseek-ai/dsh-client-ui-primitives`
  / `@deepseek-ai/dsh-client-ui-dockkit`（+ 新的 `zod` / `@tanstack/react-virtual`）；
  0.1.1 的种子表**没有 `dsh-client-store`**，于是 balance 客户端 bundle 的第一行
  `require("@deepseek-ai/dsh-client-store")` 直接抛
  `client-modules: require(...) missed the module table`（GUI 卡片显示
  「Failed to load plugins / failed to import loader entry … (@dsh-plugins/balance)」）。
  6 个 bundle 运行时的外部 require 只有 `react` / `react/jsx-runtime` /
  `dsh-client-store` / `dsh-client-ui-slots` / `dsh-client-ui-primitives`，全部在上述种子表
  内，所以**无需** `dsh.client.external` 声明。升级方式：本机 PATH 上的 `dsh` 是桌面端
  随包 CLI（本机安装目录是 `D:\DeepSeek Harness`，CLI 在
  `resources/runtime/cli/bin/dsh.cmd`；历史文档里的示例是
  `F:\DeepSeek-Harness-Desktop`。随应用自更新，实测 0.3.0-rc.4）；独立安装用
  `npm install -g @deepseek-ai/dsh@0.3.0-rc.4`（该前缀通常在
  `C:\Program Files\nodejs\node_global`，需管理员 shell），或免管理员用
  `npx -y @deepseek-ai/dsh@0.3.0-rc.4 <profile> --port 9021`
  （**别用 7993–8606 一段的端口**：Windows 的 Hyper-V 预留段会让 `webServer` 以
  `EACCES` 启动失败，实测 8099 必失败）。
  自检：`dsh --version` ≥ 0.3.0-rc.4；`dsh <profile> --dump-config` 里应能看到 6 条
  `@dsh-plugins/*` 行；`GET /` 会先返回 401 `dsh web authentication required`，控制台会
  打印带 `?token=…` 的完整 URL（**用它再取一次**才是应用页）；取到后
  `plugins/??<pkg>/client.js&rev=…`（聚合形式 0.1.7 起未变）应返回 200 而不是 404，
  随后可用 `/_dsh/session-monitor/status` 是否 200 判断宿主半是否挂上。
  注意 0.1.5 把 `healProfilesModuleFallback` 从 `prepareProfile` 移进了同步不执行的
  `composeProfile`（`--dump-config` 不会 heal），所以 `$DSH_HOME/profiles/node_modules`
  的链接只有在真正 `dsh web` 启动时才重指到启动它的那份安装。
  另外 `dsh` 的 profile 名同时就是 app 名：`dsh --profile web` 与 `dsh web` 等价，**不能**
  既给位置参数又给 `--profile`（会报 "select a profile only once"）；自建 profile 要用
  `dsh plugin --profile <name> add …` 装包，再用 `dsh <name> --port …` 启动。
- **本地调试安装**：1–2 是安装路径，3–5 是装完后的行为约定。
  1. **官方 Plugins 面板**（0.1.7 起）：侧边栏 Plugins 页可安装/启停/更新插件包，并在每一条
     插件行上提供配置入口（`plugins.row.config`，key `<bundle 包名>#<行 id>`，见
     `client-ui-plugin-manager`）。它写的就是 profile 的依赖与 bundles 两层。
  2. **CLI**：`pnpm install:profile <name>`（`scripts/install-profile.mjs`）等价于手打 7 条
     `dsh plugin --profile <name> add <本仓库路径>`——bundle 目录 + 6 个 `packages/*` 插件包。
     **可安装的是 `bundles/dsh-widgets-plugin`，不是仓库根**：根包包名 `dsh-widgets-plugin`、
     没有 `dsh.bundle`，装它只会打印 `dsh: warning: dsh-widgets-plugin declares no dsh.bundle
     — installed as a plain dependency, not a profile layer` 并静默不挂载；脚本对「把路径当
     profile 名」的写法直接报错。（目录安装是 junction 直连仓库，不拷贝。）
     该命令除了写 profile 的 `dependencies`，还会按「安装状态」
     把 bundle 追加回 `dsh.profile.bundles`。**注意：依赖已存在时它会跳过 bundles 追加**
     （实测 `Already up to date` 后 bundles 列表不变），此时必须手工把
     `@dsh-plugins/dsh-widgets-plugin` 加进 `dsh.profile.bundles`——两者缺一都不挂载：
     profile 只有 `dsh-base` / `dsh-web-app` 时插件行根本不在 loader 里，
     `/plugins/@dsh-plugins/...` 全 404；判断依据是 `dsh <profile> --dump-config` 里没有
     `# == @dsh-plugins/dsh-widgets-plugin` 这一段。
     **tarball 不是离线交付格式**：`pnpm -r pack` 会把 bundle 的 `workspace:*` 改成精确版本
     （tgz 内实测 `"@dsh-plugins/balance": "0.1.0"`），安装端 pnpm 仍去 registry 取那 6 个包
     ——「先装 6 个 tgz 再装 bundle」「7 个 tgz 一次 add」「profile 里写
     `pnpm.overrides → file:*.tgz`」实测全部 `ERR_PNPM_FETCH_404`；给别人只能走 npm 发布。
  3. **bundle 栈改动需要重启**：新增/删除 bundle 层属于启动时组合，`patchReload: live` 只热
     加载 `cordis.patch.yml`（patch 里对不存在行的配置会被忽略，不会报错）。加完 bundle 先
     `dsh <profile> --dump-config` 确认组合，再重启 `dsh web`；重启后 `/api/*` 需 401（栅栏）而
     `/_dsh/*` 未知路径 404，可用 `/_dsh/session-monitor/status` 是否 200 判断宿主半是否挂上。
  4. **浏览器半改动会自动热替换**（0.1.7 起）：`dsh-client-hmr` 对**每一行**（不限官方包）
   做 ≤500ms 的 stat 轮询，`pnpm build` 重写 `lib/client.js` 后正在运行的 `dsh web` 会推
   `rebuilt` 帧，浏览器自动替换该插件——**不必手动刷新页面**（代价是插件内 React 状态丢失：
   展开态、拖拽位置、当前分组回到默认；失败不回滚，插件列表可重试）。**Host 半改动仍需
   重启 `dsh web`**（`dsh-hmr` 默认 `root: []`，且 `ignored` 含 `**/node_modules`，junction
   安装的插件源码不在监听范围内）。
  5. **`lib/` 是 gitignore 的：拉取 src 更新后要完整跑一遍 `pnpm build`，client 阶段别中断**。
   浏览器半加载的就是本地产出的 `lib/client.js`；若上次构建只写完 host `lib/index.js` +
   `lib/types` 而 client 阶段失败/中断，GUI 会停在 `Failed to load plugins` +
   `<包名>: pending (waiting for service: <服务>)`——旧 bundle 声明了当前壳已不提供的客户端
   服务（0.1.5 → 0.1.7 迁移后实测 `settingsScope`：0.1.7 的客户端壳没有这个服务，cordis
   于是把该行留在 pending）。排查：`lib/client.js` 的 mtime 早于 `src/client/index.ts`；
   修复：`pnpm build` 后刷新页面（引导期就没激活的条目不会被 `rebuilt` 帧自动重试）。
- **自建 Tauri 会话悬浮窗（可选，不属于官方桌面端）**：`desktop/dsh-session-desktop/` 是
  Tauri 2（Rust）应用，不在 pnpm workspace 内。与官方 Electron 桌面端的分工、以及
  `dsh-smon://` 深链与 `/jump` 队列只服务于该壳这一点，见「DSH 桌面端（Electron）」与
  [COMPONENTS.md](COMPONENTS.md) §3.8。

---

## DSH 桌面端（Electron）

官方桌面端是「完整 dsh Web 应用外的一层 Electron 壳」：同一份 Web 前端、同一套插件模型与
`dsh.client` 行，所以**不是另一个插件目标**——bundle 与六个插件行与 Web 完全一致，差别只在
安装位置与三条运行时事实（文档来源、传输、窗口 chrome）。

### 目标环境

- 安装目录（下称 `<桌面端安装目录>`，各机器不同，历史文档里的示例是
  `F:\DeepSeek-Harness-Desktop`）：`resources/app.asar/dsh` 内是随包发布的 dsh
  运行时与私有 Host，**自带 dsh CLI 与 pnpm**（`resources/runtime/cli/bin/dsh.cmd`、
  `resources/runtime/pnpm`），与 npm 全局安装互不影响。
- profile 固定为 `$DSH_HOME/profiles/desktop`，由 Electron 独占；默认端口 **19387**
  （Web 版 3080），可用 `webserver.config.port` patch 覆盖。
- 应用文档来源是 `dsh-app://app/`：`/`、`/index.html`、`/assets/*`、`/favicon.svg`、
  `/manifest.webmanifest` 由壳从打包前端提供，**其余路径（含 `/_dsh/*`、`/plugins/*`）转发给已认证
  的 Host**；转发时删除 `host`/`origin`/`cookie`/`sec-fetch-site` 并注入 Host cookie，
  `/plugins/*` 响应被强制 `no-store`。因此插件 Host 路由的 `Origin` 门禁看到「无 Origin」
  （同源/非浏览器）而放行，客户端半的相对路径 `fetch('/_dsh/…')` 在桌面端与网页端同样有效。
- 壳拒绝全部 `window.open`（http(s) 交给系统浏览器）、阻止跨来源导航，渲染进程没有文件系统、
  原生 IPC 或任意 pnpm 参数；窗口关闭默认隐藏到托盘而不是退出。
- **不给插件任何通知/角标/唤醒 API**：`window.dshDesktop` 只有 `browser` / `keyboard` /
  `shortcuts` / `deviceInfo` / `updates`，壳的 `flashFrame`、Dock 提醒只服务于更新授权。
  插件要在后台提醒只能用 DOM `Notification`（渲染进程权限默认放行——`setPermissionCheckHandler`
  对非 media 一律 true；是否最终显示成 Windows toast 取决于壳的 AUMID/开始菜单快捷方式，
  属壳侧行为）或 `shell.overlay` 内的前台浮层。会话监控的 `isUserAway()` 用
  `visibilityState === 'hidden' || !document.hasFocus()`，窗口隐藏到托盘时 `hasFocus()`
  为 false，后台提醒照常触发。

### 安装到 desktop profile

CLI **不能 boot** 桌面 profile（`--dump-config` 也会报
`profile "desktop" is managed exclusively by the Electron application`），但可以装包；应用内
「插件」页写的是同一份 profile。

```sh
# 应用完全退出后（先启动过一次以初始化 profile），在仓库根执行：
pnpm install:profile desktop --cli "<桌面端安装目录>/resources/runtime/cli/bin/dsh.cmd"
# 等价手打：<那份 dsh.cmd> plugin --profile desktop add <本仓库路径>/bundles/dsh-widgets-plugin
# 本机安装目录不在 F:，而是 "D:\DeepSeek Harness"，随包 CLI 即
# "D:/DeepSeek Harness/resources/runtime/cli/bin/dsh.cmd"。
```

**`link:` 安装不会安装 bundle 的依赖**。bundle 的 6 个 `@dsh-plugins/*` 依赖声明为
`workspace:*`，profile 内的 pnpm 解析不了，于是插件包只能从
`bundles/dsh-widgets-plugin/node_modules/@dsh-plugins/*`（本仓库 workspace 软链）解析到
`packages/*` 的**真实路径**——这些路径不在任何 linked root 之下，runtime resolution 的 peer
拦截不参与，插件会加载自己 `node_modules` 里的第二份 `@deepseek-ai/*`（重复实例）。修法与
Web profile 相同：**把 6 个包也逐个 `link:` 进 profile**，使每个包成为一个 linked root，
peer 由运行时提供：

```sh
for p in dsh-balance dsh-client-ui-token-crit dsh-client-ui-session-monitor \
         dsh-client-ui-card-container dsh-client-ui-rainbow-flow dsh-client-ui-widget-manager; do
  "…/dsh.cmd" plugin --profile desktop add "<本仓库路径>/packages/$p"
done
```

（`pnpm install:profile desktop --cli "…/dsh.cmd"` 已把 bundle 与这 6 条一次做完。）

从 npm 装发布版（`add @dsh-plugins/dsh-widgets-plugin`）**不需要**这一步：pnpm 把 6 个包作为
普通依赖装进 profile，它们的 `@deepseek-ai/*` peer 由运行时的 profile 解析提供（同一份实例），
仓库路径那份不会被读到。`link:` 的 6 个包会各打印一条
`dsh: warning: <name> declares no dsh.bundle — installed as a plain dependency, not a profile layer`
（预期，它们不是 bundle 层）。

bundle 栈改动属于启动时组合，**必须重启桌面端**；改完可用隔离 profile 预检——桌面端自带
运行时也能 boot 普通 profile。下面是最小配方（自建 web profile），更贴近真实组合的
「复制 desktop profile」变体见「实测验收」第 1 条，两者择一即可：

```sh
$env:DSH_HOME="$env:TEMP\dsh-preflight"; "…/dsh.cmd" widgettest --from-default-profile web --dump-config
"…/dsh.cmd" plugin --profile widgettest add <同上 7 个包>
"…/dsh.cmd" widgettest --port 19390        # 避开 7993–8606 与 19387
```

> 0.2.1 起 `--from-default-profile` **替换**已存在的同名 profile（旧依赖/补丁会丢），
> 且 `dsh plugin` 只在 pnpm 参数**之前**读 `--profile`——上面两行就是正确顺序。

预检判据（`--dump-config` 里有 `# == @dsh-plugins/dsh-widgets-plugin` 段；启动后
`/_dsh/session-monitor/status`、`/_dsh/balance/settings` 与
`plugins/??<pkg>/client.js&rev=…` 均 200，启动日志无插件激活错误）。客户端半改动由
`dsh-client-hmr` 热替换（桌面端同样挂载该行），Host 半仍需重启。

### 桌面端专属适配（本仓库已做）

- **浮窗顶栏避让**：桌面端在文档里画自己的窗口 chrome，并在 `<html>` 上公布它占用的带
  `--dsh-frame-top-clearance`（macOS 48px = 红绿灯 + 窗口控件；Windows 40px = 标题条，同时
  是 `-webkit-app-region: drag` 的整条拖动带）。四个浮窗（balance / token-crit /
  session-monitor / card-container）各带一份 `src/client/overlay-inset.ts`，把停靠与拖动钳制
  的上边界取 `max(自身边距, 公布的带 + 20)`；Web 无此变量，行为不变。**不复用壳的
  `--dsh-frame-overlay-top`**：它全屏降到 20px，而 Windows 标题条的「应用/编辑」菜单与
  macOS 折叠侧栏的窗口控件是全屏也仍在的 `position: fixed` 元素。新增浮窗按
  `WIDGET-DEVELOPMENT.md` §2.6 照做。
- **配置面板按环境过滤**：配置弹窗与 Plugins 行的配置页只渲染**当前环境能生效**的选项。
  判定集中在每包一份的 `src/client/environment.ts`：`detectEnvironment()` 返回 `web` /
  `official-desktop` / `tauri`（官方 Electron 壳在 `dsh-app://app/` 下暴露 `window.dshDesktop`，
  自建 Tauri 壳暴露 `window.__TAURI__`；两份拷贝由 `scripts/build.mjs` 断言逐字节一致）。
  - **会话监控**：Tauri 挂件专属的三项——「桌面端会话监控」（`dsh-smon://` 拉起）、桌面 inbox 的
    「处理后自动已读」与「打开时自动全部已读」——只在 **web** 环境渲染：该挂件只与网页版部署
    （127.0.0.1:3080）通信，官方桌面端里**整段「桌面」区只留说明文案**（窗口即看板，后台提醒交给
    既有的「浏览器通知」开关）。`Notification` / WebAudio 缺失时，对应的「浏览器通知」「提示音」
    行整行省略，不留一个永远打不开的开关。
  - **小组件管理（「插件」页的「小组件」tab）**：安装指引按壳切换文案——Web 用 web profile + 重启 `dsh web`；官方桌面端用
    固定的 desktop profile（或应用内「插件」页安装）+ 完全退出重开。
  新增挂件按 `WIDGET-DEVELOPMENT.md` §2.7 照做。
- **会话监控跳转**：跳转仍走 `ctx.uiWorkspace.openSession`（客户端服务，桌面端可用）；
  `window.focus()` 无法把隐藏的 Electron 窗口提到前台，这是壳的限制。
- 线协议、`dsh.client` 行、seed 模块表与 Web 端完全一致，**Host/wire 面无需改动**。

### 实测验收

**已做（离线可复现；第 1–4 项 2026-09-30 / 桌面端 0.2.0-rc.2，第 5 项 2026-10-17 / 桌面端 0.2.1-rc.2，第 6 项 2026-10-24 / 桌面端 0.2.1-rc.3，第 7 项 2026-10-30 / 桌面端 0.2.1-rc.5，第 8 项 2026-11-06 / 桌面端 0.2.2-rc.1，
第 9 项 2026-11-16 / 桌面端 0.2.2-rc.3，
第 10 项 2026-11-19 / 桌面端 0.2.2-rc.5，
第 11 项 2026-12-14 / 桌面端 0.3.0-rc.1，
第 12 项 2026-12-15 / 桌面端 0.3.0-rc.2，
第 13 项 2026-12-17 / 桌面端 0.3.0-rc.3，
第 14 项 2026-12-21 / 桌面端 0.3.0-rc.4，
第 15 项 2026-12-29 / 桌面端 0.4.0-rc.1）**

1. **真实 bundle 栈预检**：把 `profiles/desktop` 原样复制成隔离 home 里的
   `profiles/desktoptest`（保留 `dsh-base` / `dsh-web-app` /
   `dsh-experimental-agent-team-profile` / `dsh-experimental-schedule-bundle` +
   本 bundle 五层与 7 条 `link:`），用随包 CLI 在 `$env:TEMP` 的隔离 `DSH_HOME` 启动
   （`dsh desktoptest --port 19391 --no-open`）。结果：`--dump-config` 里 6 条
   `@dsh-plugins/*` 行齐全；`/_dsh/session-monitor/{status,sessions,notifications}` 与
   `/_dsh/balance/settings` 全 200；六个 `plugins/??@dsh-plugins/*/client.js&rev=…`
   全 200（289KB/124KB/88KB/83KB/81KB/33KB）；启动日志无激活错误。
2. **Origin 门禁**：`/_dsh/session-monitor/status` 在**无 Origin**（桌面端转发后的形态，
   壳会删除该头）与 `Origin=本机 host`（网页端）下均 200，`Origin=https://evil.example.com`
   为 403——桌面端传输与既有安全门禁同时成立。
3. **顶栏避让 A/B（真实 Chromium，Playwright）**：对上面的实例注入桌面端公布的那一个
   变量 `<html style="--dsh-frame-top-clearance: 40px">`（**只注入这个变量，不要伪造
   `data-platform`/`data-windows-titlebar`**——那是壳自己的桌面判别位，伪造后
   `dsh-client-shortcuts` 之类的一等官方插件会去找不存在的 `window.dshDesktop`，客户端条目
   成批停在 pending；那次预检报的是 `web boot: 28 entries did not activate`，而当时的
   client roster 有约 75 条）：

   | 浮窗 | 网页（无该变量） | 桌面带 40px |
   |---|---|---|
   | balance 拖到左上角停靠 | top **16** | top **60** |
   | session-monitor 拖到顶边钳制 | top **6** | top **60** |
   | token-crit 拖到顶边钳制 | top **6** | top **60** |
   | card-container（无 `data-widget-id`，按「卡片容器」标题定位）拖到顶边钳制 | top **6** | top **60** |

   四种浮窗、两种模式共 8 次运行控制台均零 error / 零 pageerror；overlay 均挂载
   （`[data-widget-id]` = token-crit / session-monitor / balance，卡片容器另按标题定位）、
   彩虹流光 `data-rf-sweep="on"`。

   探针期间踩到的两个坑（复现验收时会用到）：该实例无凭据，首屏会弹**「预览版说明」→
   API Key 引导**的 `Modal`（遮罩 `aria-hidden` 但 `pointer-events: auto`），必须先点
   「稍后配置」把它关掉，否则任何浮窗都点不到；token-crit 的透明锚点覆盖整个右下角
   （`z-index: 9999`），拖动 balance 前要先把其他 `[data-widget-id]` 隐藏。
4. **真实 Electron 窗口（2026-10-05，本机运行中的应用，只读探针）**：重启后插件已加载。
   `/plugins/events` SSE 的客户端图里 6 条 `@dsh-plugins/*` 全在，六个
   `plugins/??@dsh-plugins/*/client.js` 全 200（与预检同尺寸）；
   `/_dsh/session-monitor/status` 返回本会话真实的 `tools` 折叠、`/notifications` 有 inbox
   记录、`/_dsh/balance/settings` 200；`GET /_dsh/session-monitor/jump` 的 `webAlive=true`
   持续为真——渲染进程里的客户端半确实在跑，且其相对路径 `fetch('/_dsh/…')` 经
   `dsh-app://app/` 转发到达已认证 Host。
   另记一个未定论项：`%APPDATA%\@deepseek-ai\dsh-desktop\logs` 里有两条
   `crash-*-host.log`（2026-09-30 04:32、2026-10-05 18:54），都是 `phase: running`、Host 以
   `0x40010004` 退出；两份报告的 Host stderr 尾部只有标准的 `fs.Stats` 弃用告警、渲染进程零
   error 级输出，profile 里也没有恢复流程留下的 `.bak-*`（即没走「禁用第三方 bundle」）。证据
   不支持「插件激活失败」这一解释，但成因未定论——再遇到 Host 退出请把该 log 一并提供。
5. **桌面端运行时 0.2.1-rc.2 预检（2026-10-17，隔离 home + 自建 web profile，Playwright
   真实 Chromium）**：用 `F:\DeepSeek-Harness-Desktop\resources\runtime\cli\bin\dsh.cmd`
   （`dsh --version` = 0.2.1-rc.2）在 `$env:TEMP` 的隔离 `DSH_HOME` 里
   `verify --from-default-profile web` → `dsh plugin --profile verify add` 7 个 `link:` 包
   → `dsh verify --port 19392 --no-open`。断言：`--dump-config` 里 6 条
   `@dsh-plugins/*` 行；六个 `plugins/??@dsh-plugins/*/client.js` 全 200（
   251KB/130KB/88KB/84KB/82KB/35KB）；`/_dsh/session-monitor/{status,sessions,settings,
   notifications}` 与 `/_dsh/balance/settings` 全 200；`[data-widget-id]` 三个浮窗 +
   卡片容器挂载（其托盘列出 12 个可停靠组件）；token-crit 显示 3,094,526 词元；「插件」页
   「小组件」tab 列出 5 个挂件与 4 个「配置」入口；打开 114 行会话后
   `data-rf-tool-cat` 114 / `data-rf-group-cat` 6 / `data-rf-turn-cat` 1，而
   `data-rf-latest` 与 `data-rf-latest-fold` 均为 0；控制台零 error / 零 pageerror /
   零 4xx（探针需先点掉「预览版说明」与 API Key 两个 Modal，并临时隐藏
   `[data-shell-overlay]` 才能点到侧栏会话行）。
6. **桌面端运行时 0.2.1-rc.3 预检（2026-10-24，隔离 home + 自建 web profile，Playwright
   真实 Chromium）**：同一份桌面端随包 CLI（`…\resources\runtime\cli\bin\dsh.cmd`，
   `dsh --version` = 0.2.1-rc.3）在 `$env:TEMP` 的隔离 `DSH_HOME` 里
   `widgettest --from-default-profile web` → `pnpm install:profile widgettest`（7 个
   `link:` 包）→ `dsh widgettest --port 19391 --no-open`。断言：`--dump-config` 里 6 条
   `@dsh-plugins/*` 行；六个 `plugins/??@dsh-plugins/*/client.js&rev=…` 全 200
   （254KB/142KB/87KB/87KB/83KB/35KB），外部 `require()` 仍只有 `react` /
   `react/jsx-runtime` / `dsh-client-store` / `dsh-client-ui-slots` /
   `dsh-client-ui-primitives`；`/_dsh/session-monitor/{status,sessions,settings,
   notifications}` 与 `/_dsh/balance/settings` 全 200；`[data-widget-id]` 三个浮窗可见
   （token-crit 66×26、session-monitor 270×117、balance 380×121）+ 卡片容器托盘列出
   12 个可停靠组件；`style[data-plugin]` 含 6 个 `@dsh-plugins/*`；`<html>` 上
   `data-rf-sweep="on"`；「插件」页出现「已安装 / 小组件」两个 tab，「小组件」tab 列出
   5 个挂件（4 个「配置」入口）与 bundle「DSH 小组件集」；控制台零 error / 零 warning /
   零 pageerror / 零失败请求。（探针要先用 JS 点击绕过「预览版说明」遮罩，`element.click()`
   不受遮罩拦截。）
7. **桌面端运行时 0.2.1-rc.5 预检（2026-10-30，隔离 home + 自建 web profile，Playwright /
   无头 Edge）**：同一份桌面端随包 CLI（`…\resources\runtime\cli\bin\dsh.cmd`，
   `dsh --version` = 0.2.1-rc.5）在 `$env:TEMP\dsh-rc5-verify\home` 的隔离 `DSH_HOME` 里
   `widgettest --from-default-profile web` → `pnpm install:profile widgettest --cli …`
   （7 个 `link:` 包）→ `dsh widgettest --port 19531 --no-open`。断言：`--dump-config` 里
   6 条 `@dsh-plugins/*` 行；六个 `plugins/??@dsh-plugins/*/client.js&rev=…` 全 200
   （260KB/145KB/91KB/89KB/85KB/36KB），外部 `require()` 仍只有 `react` /
   `react/jsx-runtime` / `dsh-client-store` / `dsh-client-ui-slots` /
   `dsh-client-ui-primitives`；`/_dsh/session-monitor/{status,sessions,settings,
   notifications}` 与 `/_dsh/balance/settings` 全 200；门禁矩阵 26/26（loopback 200 /
   伪造 `Host` 403 / 跨源 `Origin` 403 / JSON 路由 `Origin: null` 403 /
   `X-Forwarded-For` 无 cookie 401、带 session cookie 200 / `/widget` HTML 页
   `Origin: null` 200）；`[data-widget-id]` 三个浮窗可见（token-crit 66×26、
   session-monitor 270×117、balance 380×121）+ 卡片容器托盘列出 12 个可停靠组件；
   `style[data-plugin]` 含 6 个 `@dsh-plugins/*`；`<html>` 上 `data-rf-sweep="on"`；
   「插件」页出现「已安装 / 小组件」两个 tab，「小组件」tab 列出 5 个挂件（4 个「配置」
   入口）；控制台**零 error / 零 warning / 零 pageerror / 零失败请求**。端口避开
   7993–8606 与 19387；用户正在运行的桌面实例（`desktop`、19387）与当前 GUI（59142）
   全程未触碰。证据与可复跑探针见 `.agents/upgrade-rc5/verify/`（gitignored；
   `browser-probe` 需在临时装 `playwright-core` 的目录运行，用系统 Edge 的
   `channel: 'msedge'`）。
8. **桌面端运行时 0.2.2-rc.1 预检（2026-11-06，隔离 home + 自建 web profile，Playwright /
   无头 Edge）**：同一份桌面端随包 CLI（`…\resources\runtime\cli\bin\dsh.cmd`，
   `dsh --version` = 0.2.2-rc.1）在 `$env:TEMP\dsh-022rc1-verify\home` 的隔离 `DSH_HOME` 里
   `widgettest --from-default-profile web` → `pnpm install:profile widgettest --cli …`
   （7 个 `link:` 包）→ `dsh widgettest --port 19541 --no-open`；另把用户真实
   `~/.dsh/sessions` 的 3 个会话**只读复制**进隔离 home，用于聊天流着色与会话监控断言。
   断言：`--dump-config` 里 6 条 `@dsh-plugins/*` 行；六个
   `plugins/??@dsh-plugins/*/client.js&rev=…` 全 200
   （260KB/145KB/91KB/89KB/85KB/36KB），外部 `require()` 仍只有 `react` /
   `react/jsx-runtime` / `dsh-client-store` / `dsh-client-ui-slots` /
   `dsh-client-ui-primitives`（种子表实测只有同样 11 项）；
   `/_dsh/session-monitor/{status,sessions,settings,notifications,widget}` 与
   `/_dsh/balance/settings` 全 200；HTTP 探针 **33/33**（认证栅栏 401/303/200、门禁矩阵
   12/12、settings volatile revision 0→1、凭据脱敏、陈旧 revision 400 拒绝）；
   `[data-widget-id]` 三个浮窗可见（token-crit 66×26、session-monitor 270×157、
   balance 380×121）+ 卡片容器托盘列出 **16 个**可停靠组件（0.2.2 新增官方浮层；
   上一轮是 12 个，属预期变化）；`style[data-plugin]` 含 6 个 `@dsh-plugins/*`；
   `<html>` 上 `data-rf-sweep="on"`；打开复制会话后 `data-rf-tool-cat=148` /
   `data-rf-group-cat=3` / `data-rf-turn-cat=2`，而 **`data-rf-latest` /
   `data-rf-latest-fold` 均为 0**（0.2.2 的 chat-flow DOM 契约仍被选择器命中）；会话监控
   行渲染 cwd chip（title 全路径）；token-crit 底栏开关 `[data-shell-bottom]`
   0→**26px**→0（齿轮是 `div[role=button][aria-label=设置]`，不是 `<button>`）；
   「插件」页出现「已安装 / 小组件」两个 tab，5 个挂件、4 个「配置」入口、卡片容器与
   彩虹流光配置页可见；**零 pageerror、零 failed request**。控制台仅 2 条官方
   `/api/changes.summary` 404（`Change summary unavailable.`——复制会话没有 change
   summary 数据，官方路由行为，与本仓库插件无关；直接对任意复制会话复测同样 404）。
   端口 19541 避开 7993–8606 与 19387；用户正在运行的桌面实例与当前 GUI 全程未触碰。
   证据与可复跑探针见 `.agents/upgrade-022-rc1/verify/`（gitignored；`browser-probe`
   需在临时装 `playwright-core` 的目录运行，用系统 Edge 的 `channel: 'msedge'`；
   `?token=` 一次性，重启实例后需重新取 token）。

9. **桌面端运行时 0.2.2-rc.3 预检（2026-11-16，隔离 home + 自建 web profile，Playwright /
   无头 Edge）**：同一份桌面端随包 CLI（`…\resources\runtime\cli\bin\dsh.cmd`，
   `dsh --version` = 0.2.2-rc.3）在 `$env:TEMP\dsh-022rc3-verify\home` 的隔离 `DSH_HOME` 里
   `widgettest --from-default-profile web` → `pnpm install:profile widgettest --cli …`
   （7 个 `link:` 包）→ `dsh widgettest --port 19541 --no-open`；同样把 3 个真实会话
   只读复制进隔离 home。断言：`--dump-config` 里 6 条 `@dsh-plugins/*` 行且无 engines
   告警（`>=0.2.2-rc.3 <0.3.0` 被接受）；六个
   `plugins/??@dsh-plugins/*/client.js&rev=…` 全 200（293KB/89KB/142KB/87KB/83KB/35KB），
   外部 `require()` 仍只有 `react` / `react/jsx-runtime` / `dsh-client-store` /
   `dsh-client-ui-slots` / `dsh-client-ui-primitives`（种子表实测同样 11 项，
   `missing=[]`、`extra=[]`）；`/_dsh/session-monitor/{status,sessions,settings,
   notifications,widget}` 与 `/_dsh/balance/settings` 全 200；HTTP 探针 **33/33**
   （认证栅栏 401→303+Set-Cookie→200、门禁矩阵 12/12、settings volatile revision 0→1、
   凭据脱敏、陈旧 revision 400 `settings-rejected`）；`[data-widget-id]` 三个浮窗可见
   （token-crit 66×26、session-monitor 270×207、balance 380×121）+ 卡片容器托盘列出
   **18 个**可停靠组件（rc.3 又多了官方浮层；上一轮 16 个）；`style[data-plugin]` 含
   6 个 `@dsh-plugins/*`；`<html>` 上 `data-rf-sweep="on"`；打开复制会话后
   `data-rf-tool-cat=250` / `data-rf-group-cat=2` / `data-rf-turn-cat=2`，而
   **`data-rf-latest` / `data-rf-latest-fold` 均为 0**；会话监控行渲染 cwd chip
   （title 全路径）；token-crit 底栏 `[data-shell-bottom]` 0→**26px**→0；
   「插件」页「已安装 / 小组件」两个 tab、5 个挂件、4 个「配置」入口、卡片容器与彩虹
   流光配置页可见；**零 pageerror、零 failed request**。控制台只有官方
   `/api/changes.summary` 404（同第 8 项，复制会话无 change summary 数据）。
   浏览器探针原始 20 项里 15 项直接通过，另 2 项是探针自身的假阴性（监控行跳转按整行
   文本比对、底栏齿轮选择器写成 `<button>`），用 `recheck-probe.mjs` 按真实 DOM 选择器
   （`[data-widget-id="session-monitor"] [class*="_row_"]` /
   `div[role=button][aria-label=设置]`）复验 **PASS**；剩下 3 项即上述 404。
   证据与可复跑探针见 `.agents/upgrade-022-rc3/verify/`（`http-evidence.json`、
   `browser-evidence.json`、`recheck-evidence.json`、`monitor-dom.json`；
   `?token=` 一次性，重启实例后需重新取 token）。

10. **桌面端运行时 0.2.2-rc.5 预检（2026-11-19，隔离 home + 自建 web profile，
    Playwright / 无头 Edge）**：桌面端随包 CLI（`…\resources\runtime\cli\bin\dsh.cmd`，
    `dsh --version` = 0.2.2-rc.5）在 `$env:TEMP\dsh-022rc5-verify\home` 的隔离 `DSH_HOME` 里
    `widgettest --from-default-profile web` → `pnpm install:profile widgettest --cli …`
    （7 个 `link:` 包）→ `dsh widgettest --port 19395 --no-open`；同样把 2 个真实会话
    只读复制进隔离 home。断言：`--dump-config` 里 6 条 `@dsh-plugins/*` 行齐全、无
    engines 告警（`>=0.2.2-rc.5 <0.3.0` 被接受）；六个
    `plugins/??@dsh-plugins/*/client.js&rev=…` 全 200（299KB/90KB/143KB/89KB/84KB/35KB），
    外部 `require()` 仍只有 `react` / `react/jsx-runtime` / `dsh-client-store` /
    `dsh-client-ui-slots` / `dsh-client-ui-primitives`（种子表同样 11 项、`missing=[]`）；
    `/_dsh/session-monitor/{status,sessions,settings,notifications,widget}` 与
    `/_dsh/balance/settings` 全 200，匿名 loopback 读 `/status` 也是 200（门禁放行
    loopback）；HTTP 探针 **14/14**（401 → `?token=` 303 + Set-Cookie → 200 的认证栅栏、
    六个插件资源、六条 Host 路由）；`[data-widget-id]` 三个浮窗可见（token-crit 66×26、
    session-monitor 270×157、balance 380×121）+ 卡片容器托盘列出 **18 个**可停靠组件；
    `style[data-plugin]` 含 6 个 `@dsh-plugins/*`；`<html>` 上 `data-rf-sweep="on"`；
    打开复制会话后 `data-rf-tool-cat=344` / `data-rf-group-cat=4` / `data-rf-turn-cat=2`，
    而 **`data-rf-latest` / `data-rf-latest-fold` 均为 0**；会话监控行渲染 cwd chip
    （title 全路径）；token-crit 底栏 `[data-shell-bottom]` 0→**26px**→0；「插件」页
    「已安装 / 小组件」两个 tab、5 个挂件、4 个「配置」入口、卡片容器与彩虹流光配置页
    可见。浏览器探针原始 20 项里 15 项直接通过，另 2 项是探针自身的假阴性（监控行跳转
    按整行文本比对，当前行多一个「当前」徽标；底栏齿轮实际是
    `div[role=button][aria-label=设置]` 而不是 `<button>`），已用 `recheck-probe.mjs`
    复验 **PASS**；剩下 3 项是复制会话带来的官方 `/api/changes.summary` 404
    （`dsh-workspace-changes` 只认本进程播报过的 seq）——把 `sessions` 停用后重跑
    `clean-probe.mjs`：3 个浮窗 + 卡片容器 + 彩虹流光 + 6 条 `style[data-plugin]` 全在，
    **零 console error / 零 pageerror / 零 ≥400 响应**，证明那 3 个 404 只是夹具产物。
    证据与可复跑探针见 `.agents/upgrade-022-rc5/verify/`（`http-probe.mjs` /
    `browser-probe.mjs` / `recheck-probe.mjs` / `clean-probe.mjs` 与三份 evidence JSON、
    截图；`?token=` 一次性，重启实例后需重新取 token）。

11. **桌面端运行时 0.3.0-rc.1 预检（2026-12-14，隔离 home + 自建 web profile，
    Playwright / 无头 Edge）**：桌面端随包 CLI（`…\resources\runtime\cli\bin\dsh.cmd`，
    `dsh --version` = 0.3.0-rc.1，自带 pnpm 11.28.5）在 `$env:TEMP\dsh-030rc1-verify\home`
    的隔离 `DSH_HOME` 里 `widgettest --from-default-profile web` →
    `pnpm install:profile widgettest --cli …`（7 个 `link:` 包）→
    `dsh widgettest --port 19395 --no-open`；把真实 home 的
    `~\.dsh\sessions\--D-project-dsh-widgets-plugin--`（34 文件 / 32.1 MB）只读复制进隔离
    home 做种子会话。断言：`--dump-config` 里 6 条 `@dsh-plugins/*` 行齐全、无 engines
    告警（`>=0.3.0-rc.1 <0.4.0` 被接受）；六个 `plugins/??@dsh-plugins/*/client.js&rev=…`
    全 200（298791 / 90088 / 143355 / 88632 / 84081 / 35002 B），外部 `require()` 仍只有
    `react` / `react/jsx-runtime` / `dsh-client-store` / `dsh-client-ui-slots` /
    `dsh-client-ui-primitives`（种子表同样 11 项）；`/_dsh/session-monitor/{status,
    sessions,settings,notifications,widget}` 与 `/_dsh/balance/settings` 全 200，匿名
    loopback 读 `/status` 也是 200（`auth: routeAuth` 策略放行 loopback；**0.3.0 的
    `WebRoute.auth` 默认 `required`，不显式声明的裸路由一律 401**）；HTTP 探针 **14/14**；
    `[data-widget-id]` 三个浮窗可见（token-crit 66×26 @1356,744、session-monitor
    270×422 @1154,328、balance 308×121 @1116,763）+ 卡片容器托盘列出 **25 个**可停靠组件
    （官方 22 + 本仓库 3）；`style[data-plugin]` 含 6 个 `@dsh-plugins/*`；`<html>` 上
    `data-rf-sweep="on"`；打开种子会话后 `data-rf-tool-cat=444` / `data-rf-group-cat=5` /
    `data-rf-turn-cat=1`，`data-rf-latest` / `data-rf-latest-fold` 均为 0；会话监控 14 行
    全有 cwd 徽标（`title` 全路径，靠 `SessionSummary.cwd` 一等字段）、点行跳转成功；
    token-crit 底栏 `[data-shell-bottom]` 0→**26px**→0（文案含「词元22.3M…Token 暴击」）；
    「插件」页「已安装 / 小组件」两个 tab、5 个挂件、4 个「配置」入口、卡片容器与彩虹流光
    配置页可见。浏览器探针 **20/20 PASS**，控制台零真实 error / 零 uncaught / 零真实 4xx
    （`/api/changes.summary` 404 是种子会话没带 0.3.0 session-data 的夹具产物，已列入
    benign 白名单；无 cookie 直连该路由返回 401，说明路由已注册）。判断「0.3.0 首屏改版」
    的三处探针修正：会话列表搬到**右侧栏**（`div[class*="rowTitle"]` 的 x≈1187，行容器
    `div[role="button"][title="跳转"]`）、登录后先落在**工作区选择页**、token-crit 齿轮是
    `div[role="button"][aria-label="设置"]` 不是 `<button>`。证据与可复跑探针见
    `.agents/upgrade-030-rc1/verify/`（`http-probe.mjs` / `browser-probe.mjs` /
    `verify-remaining.mjs` / `diag-sidebar.mjs` / `session-open.mjs` / `find-404.mjs`；
    `?token=` 一次性，重启实例后需重新取 token）。

12. **桌面端运行时 0.3.0-rc.2 预检（2026-12-15，隔离 home + 自建 web profile，
    Playwright / 无头 Edge）**：桌面端随包 CLI（`…\resources\runtime\cli\bin\dsh.cmd`，
    `dsh --version` = 0.3.0-rc.2）在 `$env:TEMP\dsh-030rc2-verify\home` 的隔离 `DSH_HOME`
    里 `widgettest --from-default-profile web` → `pnpm install:profile widgettest --cli …`
    （7 个 `link:` 包）→ `dsh widgettest --port 19396 --no-open`；把真实 home 的
    `~\.dsh\sessions\--D-project-dsh-widgets-plugin--`（35 文件 / 34,972,827 B）只读复制进
    隔离 home 做种子会话。`--dump-config` 退出 0，6 条 `@dsh-plugins/*` 行齐全、无
    engines 告警（`>=0.3.0-rc.2 <0.4.0` 被接受）。HTTP 探针 **14/14 PASS**：首页 200、
    六个 `plugins/??@dsh-plugins/*/client.js&rev=…` 全 200（298791 / 90088 / 143452 /
    88632 / 84081 / 35002 B），`/_dsh/session-monitor/{status,sessions,settings,notifications,
    widget}` 与 `/_dsh/balance/settings` 全 200，匿名 loopback 读 `/status` 仍 200
    （`auth: routeAuth` 策略未变）。浏览器探针 **20/20 PASS**：`[data-widget-id]` 三个
    浮窗（token-crit / session-monitor / balance）可见；卡片容器托盘列 **26 个**可停靠组件
    （官方 23 + 本仓库 3）；6 个 `style[data-plugin]` 与 `<html data-rf-sweep="on">` 均在；
    打开种子会话后 `data-rf-tool-cat=149` / `data-rf-group-cat=1` / `data-rf-turn-cat=1`，
    `data-rf-latest` / `data-rf-latest-fold` 归 0；会话监控 15 行全有 cwd 徽标（`title`
    为完整路径）；点击监控第 2 行后 `current` 标记从索引 0 移到点击的索引 1（同一行完成
    跳转；冷会话未打开前 `displayTitle` 回退为工作区 basename、打开后才显示真实标题，
    rc.1 证据里未打开的旧行同样如此，因此探针按行索引/标记迁移断言而非按标题文本比对）；
    token-crit 底栏 `[data-shell-bottom]` 0→**26px**→0（文案含「词元41.2M…Token 暴击」）；
    「插件」页「已安装 / 小组件」两 tab、5 个挂件、4 个「配置」入口、卡片容器与彩虹流光
    配置页均可见。浏览器控制台零真实 error / 零 uncaught / 零真实失败请求（仅 1 条
    `/favicon` 类之外的 benign `/api/changes.summary` 404：种子冷会话没带 rc.2 的
    session-data，属夹具产物）。证据与可复跑脚本在 `.agents/upgrade-030-rc2/verify/`
    （`http-probe.mjs` / `browser-probe.mjs` + `evidence/` 的浏览器与插件页 JSON、截图；
    `?token=` 一次性，重启实例后需重新取 token）。验证完毕已停止隔离实例并确认 19396
    端口释放。

13. **桌面端运行时 0.3.0-rc.3 验收（2026-12-17，隔离 home + 自建 web profile，
    Playwright / 无头 Edge）**：桌面端随包 CLI（`…\resources\runtime\cli\bin\dsh.cmd`，
    `dsh --version` = 0.3.0-rc.3）在 `$env:TEMP\dsh-030rc3-verify\home` 的隔离 `DSH_HOME`
    里 `widgettest --from-default-profile web --dump-config`（创建后打印并退出）→
    `pnpm install:profile widgettest --cli …`（7 个 `link:` 包）→
    `dsh widgettest --port 19408 --no-open`；仅把 rc.2 隔离夹具的 sessions（36 文件，
    不是真实 home）只读复制过来做种子会话。`--dump-config` 退出 0，6 条
    `@dsh-plugins/*` 行齐全、无 engines/激活告警（`>=0.3.0-rc.3 <0.4.0` 被接受）。
    HTTP 探针 **14/14 PASS**：首页 200（54600 B）、六个
    `plugins/??@dsh-plugins/*/client.js&rev=…` 全 200（298791 / 102677 / 143452 /
    88632 / 84081 / 35002 B），`/_dsh/session-monitor/{status,sessions,settings,
    notifications,widget}` 与 `/_dsh/balance/settings` 全 200，匿名 loopback 读
    `/status` 仍 200。浏览器探针 **20/20 PASS**：三个 `[data-widget-id]` 浮窗
    （token-crit / session-monitor / balance）可见；卡片容器托盘列 **26 个**可停靠组件
    （官方 23 + 本仓库 3）；6 个 `style[data-plugin]` 与 `<html data-rf-sweep="on">`
    均在；打开种子会话后 `data-rf-tool-cat=149` / `data-rf-group-cat=1` /
    `data-rf-turn-cat=1`，`data-rf-latest` / `data-rf-latest-fold` 归 0；会话监控 15 行
    全有 cwd 徽标（`title` 为 `D:\project\dsh-widgets-plugin`）；点击监控第 2 行后
    `current` 标记从索引 0 移到 1，冷会话标题由回退名变为真实标题
    `升级 harness 版本`；token-crit 底栏 `[data-shell-bottom]` 0→**26px**→0
    （文案含「词元41.2M…Token 暴击」）；「插件」页「已安装 / 小组件」两 tab、5 个挂件、
    4 个「配置」入口、卡片容器与彩虹流光配置页均可见。浏览器控制台零真实 error /
    零 uncaught / 零真实失败请求（仅 1 条 benign `/api/changes.summary` 404：种子冷会话
    未带 session-data，属夹具产物）。首次浏览器运行 **18/20**：探针 `clickSessionRow`
    命中了带 `current` 的已活动行，rc.3 首屏停在 workspace picker，点击当前行是 no-op，
    导致未打开聊天流、上色计数为 0；修正**仅 rc.3 验证副本**跳过 `current` 行后复跑
    20/20，原日志保留为 `browser-probe-attempt1-current-row.log`，不是插件回归。
    证据与可复跑脚本在 `.agents/upgrade-030-rc3/verify/`（`http-probe.mjs` /
    `browser-probe.mjs` + `evidence/` 的浏览器 JSON、截图及上述日志；`?token=` 一次性，
    重启实例后需重新取 token）。验证完毕已停止隔离实例并确认 19408 端口释放。

14. **桌面端运行时 0.3.0-rc.4 验收（2026-12-21，隔离 home + 自建 web profile，
    Playwright / 无头 Edge）**：桌面端随包 CLI（`…\resources\runtime\cli\bin\dsh.cmd`，
    `dsh --version` = 0.3.0-rc.4）在 `$env:TEMP\dsh-030rc4-verify\home` 的隔离 `DSH_HOME`
    里 `widgettest --from-default-profile web --dump-config`（创建后打印并退出）→
    `pnpm install:profile widgettest --cli …`（7 个 `link:` 包）→
    `dsh widgettest --port 19409 --no-open`；仅把 rc.3 隔离夹具的 sessions（37 文件，
    不是真实 home）复制过来做种子会话。`--dump-config` 退出 0，6 条
    `@dsh-plugins/*` 行齐全、无 engines/激活告警（`>=0.3.0-rc.4 <0.4.0` 被接受）。
    HTTP 探针 **14/14 PASS**：首页 200（54600 B）、六个
    `plugins/??@dsh-plugins/*/client.js&rev=…` 全 200（298791 / 102677 / 143452 /
    88632 / 84081 / 35002 B），`/_dsh/session-monitor/{status,sessions,settings,
    notifications,widget}` 与 `/_dsh/balance/settings` 全 200，匿名 loopback 读
    `/status` 仍 200。浏览器探针 **20/20 PASS**：三个 `[data-widget-id]` 浮窗
    （token-crit / session-monitor / balance）可见；卡片容器托盘列 **26 个**可停靠组件
    （官方 23 + 本仓库 3）；6 个 `style[data-plugin]` 与 `<html data-rf-sweep="on">`
    均在；打开种子会话后 `data-rf-tool-cat=149` / `data-rf-group-cat=1` /
    `data-rf-turn-cat=1`，`data-rf-latest` / `data-rf-latest-fold` 归 0；会话监控 15 行
    全有 cwd 徽标（`title` 为 `D:\project\dsh-widgets-plugin`）；点击监控第 2 行后
    `current` 标记从索引 0 移到 1，活动行由「升级最新 Harness」切换到「升级 harness 版本」；
    token-crit 底栏 `[data-shell-bottom]` 0→**26px**→0（文案含「词元41.2M…Token 暴击」）；
    「插件」页「已安装 / 小组件」两 tab、5 个挂件、4 个「配置」入口、卡片容器与彩虹流光
    配置页均可见。浏览器控制台零真实 error / 零 uncaught / 零真实失败请求（仅 1 条 benign
    `/favicon` 404）。首次浏览器运行 **18/20**：rc.4 首屏水合尚未稳定时探针选中并点击目标行，
    点击落空（no-op）未打开聊天流，连带 `rainbow-flow` 上色计数为 0；独立诊断
    `diagnose-open.mjs` 等水合稳定（15 行、无 current）后点击非 current 行，2 秒内
    `[data-chat-flow]` 出现、上色计数 149/1/1、`latest` 归 0、零 console/page error，
    证实不是插件回归。探针**验证副本**改为先等监控行 ≥2 且有 current 行、再等 1.5s，
    最多重试 3 次后复跑 20/20；原日志保留为 `browser-probe-attempt1.log`，首轮证据在
    `evidence-attempt1/`。证据与可复跑脚本在 `.agents/upgrade-030-rc4/verify/`
    （`http-probe.mjs` / `browser-probe.mjs` / `diagnose-open.mjs` + `evidence/` 的浏览器
    JSON、截图、`browser-evidence.json`；`?token=` 一次性，重启实例后需重新取 token）。
    验证完毕已停止隔离实例并确认 19409 端口释放。

15. **桌面端运行时 0.4.0-rc.1 验收（2026-12-29，隔离 home + 自建 web profile，
    Playwright / 无头 Edge）**：桌面端随包 CLI（`…\resources\runtime\cli\bin\dsh.cmd`，
    `dsh --version` = 0.4.0-rc.1）在 `$env:TEMP\dsh-040rc1-06-verify\home` 的隔离 `DSH_HOME`
    里 `widgettest --from-default-profile web --dump-config`（创建后打印并退出）→
    `pnpm install:profile widgettest --cli …`（7 个 `link:` 包）→ 把真实 home 的
    `~\.dsh\sessions\--D-project-dsh-widgets-plugin--` 只读复制进隔离 home 做种子会话（40 文件 /
    41,388,634 B；只用项目内会话，不复制凭据）。`--dump-config` 退出 0，6 条
    `@dsh-plugins/*` 行齐全（引擎范围 `>=0.4.0-rc.1 <0.5.0` 被接受，无 engines/激活告警）。
    **首轮浏览器探针 18/20**：两项失败并非插件回归——种子会话使用了桌面端启用的 `auto`
    权限预设，默认 `web` profile 没有它的 integration，Host 在点击恢复会话时报
    `permission: cannot restore preset "auto" without its active integration`
    （`api/commands/list` 返回 `gateway/internal: resume failed …`），会话随即从客户端列表移除，
    于是“监控行 current 标记/跳转”与依赖当前会话的“token-crit 底栏”都读不到当前会话。
    按真实 `desktop` profile 的官方 bundle 清单，在隔离 profile 上补装
    `@deepseek-ai/dsh-experimental-auto-review@0.4.0-rc.1`
    （`dsh plugin --profile widgettest add …`，仅隔离 home）并重启实例后复跑：
    HTTP 探针 **14/14 PASS**（首页 200，55371 B；六个 `plugins/??@dsh-plugins/*/client.js&rev=…`
    全 200：298789 / 102677 / 143452 / 88632 / 84992 / 35002 B；
    `/_dsh/session-monitor/{status,sessions,settings,notifications,widget}` 与
    `/_dsh/balance/settings` 全 200；匿名 loopback 读 `/status` 仍 200）。
    浏览器探针 **20/20 PASS**：三个 `[data-widget-id]` 浮窗可见（token-crit 66×26 @1356,744、
    session-monitor 270×422 @1154,328、balance 401×121 @1023,763）；卡片容器托盘列 **28 个**
    可停靠组件（官方 25 + 本仓库 3）；6 个 `style[data-plugin]` 与 `<html data-rf-sweep="on">`
    均在；点击监控行打开种子会话（“升级最新 harness”，聊天流出现）后
    `data-rf-tool-cat=274` / `data-rf-group-cat=5` / `data-rf-turn-cat=1`，
    `data-rf-latest` / `data-rf-latest-fold` 归 0；会话监控 19 行全带 cwd 徽标（title 为
    `D:\project\dsh-widgets-plugin`）；点击监控第 2 行后 `current` 标记由索引 0 移到 1、活动行
    由“升级最新 harness”切到“升级最新 Harness”；token-crit 底栏 `[data-shell-bottom]`
    0→**26px**→0（文案“词元10.7M 输入 10.6M · 缓存 9.9M · 输出 99.1K Token 暴击”）；
    「插件」页「已安装 / 小组件」两 tab、5 个挂件、4 个「配置」入口、卡片容器与彩虹流光配置页
    均可见；打开会话后的 DOM 里仍有 token-crit 会话面板的 `token-crit-usage` 分栏
    （累计用量/上下文占用/缓存命中）。浏览器控制台零真实 error / 零 uncaught / 零真实失败请求
    （仅 1 条 benign `/favicon` 404）。证据与可复跑脚本在 `.agents/upgrade-040-rc1/verify/`
    （`http-probe.mjs` / `browser-probe.mjs` / `diagnose-040.mjs` / `diagnose-040b.mjs` /
    `net-040.mjs` + `evidence/`（首轮 18/20）、`evidence-attempt2/`（20/20）、
    `browser-probe.log` / `browser-probe-attempt2.log`、`server.log`、诊断 JSON；
    `?token=` 一次性，重启实例后需重新取 token）。验证完毕已停止隔离实例并确认 19411 端口释放。

**仍需人眼确认（真实 Electron 窗口，浏览器探针不能替代）**：窗口 chrome 与浮窗的实际叠放
（是否被原生窗口按钮遮挡；可在 DevTools 里跑
`[...document.querySelectorAll('[data-widget-id]')].map((el) => [el.dataset.widgetId, el.getBoundingClientRect().top])`
看四个浮窗的 top 是否 ≥ 60）、`dsh-client-hmr` 对**本插件**的热替换（要 touch 一次
`lib/client.js` 才触发，会重置挂件内 React 状态），以及 Windows 上 DOM `Notification` 是否
真的渲染成系统 toast（壳侧 AUMID）。
