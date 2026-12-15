# @dsh-plugins/client-ui-token-crit

[English](README.md) | 中文

浮动的 token 用量「暴击伤害」计量挂件（web 端插件）。纯 UI 插件：在
`shell.overlay` 里注册一个可拖动、可缩放、可折叠的透明挂件，实时显示当前
会话累计 token 用量，并在用量增长时触发网游风格的暴击动效。它还会向
0.3.0 官方会话面板贡献原生的用量分栏。

## 预览

![Token 暴击挂件预览：实时用量计数与暴击动效](../../docs/previews/token-crit-widget.png)

## 特性

- **实时累计用量**：通过标准 `useSessions` prop 读取 `tokenUsage` 会话投影
  （输入 + 缓存读 + 缓存写 + 输出），无需 Host RPC、无需轮询（投影推送帧
  是响应式的）。
- **底部状态栏（0.2.1 `shell.bottom`）**：⚙ 设置面板可开启窗口底部通栏，显示当前会话的
  词元总量与输入 / 缓存 / 输出拆分；默认关、无选中会话时不渲染，官方「底部面板」插件
  启用时自动让位（该槽为单占位，本插件以更低优先级注册）。
- **原生会话面板（0.3.0）**：向官方会话面板贡献「Token 用量」分栏
  （`conversation.session.panel.section`，order 110）。显示当前会话累计词元总量、
  上下文窗口占用（下一请求估算，优先 `projectedTokens`、缺失时回退 `pressureTokens`；
  达到 80% 警示、95% 进入危急配色，配有可访问的进度条）以及缓存命中率
  （`cacheRead / (uncachedInput + cacheRead + cacheWrite)`）。某行缺少数据时单独隐藏；
  已上报的零值是合法数据：累计为 0 显示 `0 tok`，上下文估算为 0 显示 `0%` 与空进度条。
  该分栏跟随应用语言、明暗主题与减弱动效偏好。无需额外配置：在「对话」视图头部打开
  「会话面板」即可查看。在「小组件」管理页关闭本挂件会同步隐藏该分栏，停靠到
  卡片容器则不会。
- **暴击动效**：增长时震屏 + 爆闪 + 飘出「输入 / 输出」分流的 `+N` 伤害数字、
  粒子迸溅、连击计数，大额触发霓虹品红 `暴击!` / `CRIT!`、屏幕边缘泛光、可选音效。
- **赛博朋克 HUD 风格**：数字为青↔品红霓虹渐变 + 色差（RGB 分离）辉光、HUD
  角标；暴击配色统一为青/品红（输入=青色、输出=品红、暴击=热粉）。数字与标签带
  有「故障霓虹灯管」式闪烁（随机亮度骤降，由动画循环驱动，不受徽章重挂载影响），
  闪烁时还会穿插随机字符乱码（保留逗号，数字仍可辨认）。
- **常驻粒子**：透明背景下缓缓上浮的火烬粒子（数量、颜色可调）。
- **浅色背景适配**：自动检测宿主主题（回退到系统配色偏好），在浅色界面下切换到
  更深饱和的霓虹配色 + 常规合成，保证可读；设置面板可手动选「自动 / 深色 / 浅色」。
- **可配置**：⚙ 设置面板自身也随语言切换（跟随挂件的语言开关），实时调节语言、
  数字格式/字号、标签、连击、粒子、暴击阈值/比例、音效、边缘泛光、霓虹闪烁/
  乱码故障强度（关/低/中/高）；全部设置（含位置、缩放与面板各选项）写入
  `localStorage`。面板里的 ⚡「测试特效」按钮可随时重播完整暴击动效（伤害数字、
  粒子、连击、边缘泛光、音效），不会改变真实计数。
- **支持减弱动效**：当系统开启 `prefers-reduced-motion` 时，装饰性动效——数字
  弹跳、暴击抖动/闪光、边缘泛光、霓虹闪烁、乱码与常驻粒子漂移——都会关闭，而核心
  暴击反馈（浮动伤害数字 + 粒子迸溅）仍保留。

## 结构

```
src/index.ts                  # Host 空 apply（纯 UI 插件）
src/client/index.ts           # 浏览器 apply + inject
src/client/TokenCritWidget.tsx
src/client/TokenCritFx.ts     # Canvas 特效层（粒子 / 飘字 / 连击）
src/client/TokenCritWidget.module.css
src/client/locales.ts         # 原生会话面板分栏的中/英字典
src/client/panel-metrics.ts   # 纯函数：词元总量 / 缓存命中 / 上下文占用
src/client/panel-visibility.ts # 将「小组件」管理页的关闭状态映射为可观察源
src/client/SessionPanelSection.tsx
src/client/SessionPanelSection.module.css
lib/index.js                  # Host 构建产物（静态）
lib/client.js                 # 浏览器构建产物（ModuleLoader CJS bundle）
```

## 构建

根目录 `scripts/build.mjs` 用 esbuild 构建；本包在其中的
「Token-crit client bundle」段产出 `lib/client.js`：

```bash
pnpm install
pnpm build   # 等价于 node scripts/build.mjs
```

## 挂载

这是一个纯客户端 surface 插件：把它（连同其 `dsh.client` 声明的依赖）加入
部署的 web 插件表 / host `cordis.yml` 后，浏览器端通过
`exports["./client"]` 加载 `lib/client.js` 并在 `shell.overlay` 中渲染挂件。
推荐直接安装 `@dsh-plugins/dsh-widgets-plugin`（发布后
`dsh plugin --profile <name> add @dsh-plugins/dsh-widgets-plugin`），一次挂载本挂件
与余额看板等全部小组件；本地开发可直接 `link:` 本仓库 bundle（见根 README「安装」）。

## 使用

挂载后无需配置——打开任意会话即可看到挂件：

1. **查看用量**——打开会话，透明挂件实时显示会话累计 token 用量（输入 / 缓存读 /
   缓存写 / 输出），用量增长时触发暴击动效与 `+N` 伤害数字。
2. **打开原生会话面板**——切到「对话」视图，点头部的会话面板开关。会话上报词元
   用量投影后（包括合法的全零投影），「Token 用量」分栏会列出累计用量、上下文占用（有估算值与窗口时）和
   缓存命中率（提示词输入非零时）。悬停行可查看口径。在「小组件」管理页关闭挂件
   会一并隐藏该分栏；停靠到卡片容器则不会。
3. **调整形态**——拖头部移动、拖角缩放、点收起按钮缩成胶囊。挂件位置与设置面板都经
   `client/overlay-inset.ts` 钳制：在官方 Electron 桌面端（Windows 40px 标题条 /
   macOS 48px 红绿灯带）顶边会停在窗口 chrome 之下，不会钻到标题条或原生窗口按钮
   下面；网页端没有该 chrome 带，位置行为不变。
4. **打开设置**——点挂件上的 ⚙ 实时调节语言（中/英）、数字格式/字号、标签、连击、
   粒子数量与颜色、暴击阈值/比例、音效、边缘泛光；所有设置（面板选项、位置与缩放）
   自动写入 `localStorage`，刷新页面后保持。点 ⚡「测试特效」可预览完整暴击效果，
   不影响真实计数。
5. **隐藏**——设置面板可隐藏挂件；之后通过宿主的 web 插件表重新启用。
