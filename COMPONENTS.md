# 组件管理列表（Component Registry）

本文件是 `dsh-widgets-plugin` 仓库的组件登记册：仓库里每一个组件、发布包、插槽注册点、
构建产物、依赖关系与维护要求的唯一清单。**新增或修改组件时，请同步更新本表**（总览 →
明细 → 插槽 → 产物 → 维护清单），发布前按第 7 节过一遍。

> 术语约定：
> - **组件**：一个可独立识别的最小可交付单元（服务、Provider、挂件、插件页 tab、bundle）。
> - **包**：发布到 npm 的容器（`@dsh-plugins/*`），一个包可含多个组件。
> - **插槽（slot）**：Harness 浏览器端/宿主的扩展点（`shell.overlay`、`plugins.tab`、`remote`、`webServer`）。

---

## 1. 组件总览

| # | 组件 | 类型 | 所属包 | 呈现位置 | 一句话说明 |
|---|---|---|---|---|---|
| 1 | balance 能力缝隙（Host） | 能力缝隙 | `@dsh-plugins/balance` | Host 服务 | `ctx.balance`（`BalanceRuntime`）：绑定提供商路由，应答 `balance/query`、`balance/list` Remote |
| 2 | balance Remote 挂载（Client） | 客户端服务 | `@dsh-plugins/balance` | client `remote` 服务 | 把生成的 balance Remote（`balance/query` + `balance/list`）挂进 client 的 `remote` |
| 3 | 余额厂商 Provider ×5 | Host 插件 | `@dsh-plugins/balance` | Host | deepseek / moonshot / openrouter / siliconflow / new-api 五个真实余额查询 |
| 4 | 不支持厂商占位 ×5 | Host 插件 | `@dsh-plugins/balance` | Host | openai / anthropic / google / xai / mistral 的「无公开余额接口」占位 |
| 5 | 余额设置 Web 后端 | Host Web 路由 | `@dsh-plugins/balance` | `/_dsh/balance/settings` | 供应商配置面板的 GET 快照（脱敏）与 POST 持久化 |
| 6 | 余额看板挂件 `BalanceWidget` | Web 挂件 | `@dsh-plugins/balance` | `shell.overlay`（order 100） | 浮动余额看板：视口内拖动/角吸附/缩放/折叠过渡、滚动金额、趋势箭头、单/多账户视图（**已登录官方 DeepSeek 账号的钱包行同时出现在单账户视图下方、多账户列表；无 provider 余额时胶囊与卡片也回退显示；主余额随当前会话模型路由切换——官方账号路由 `deepseek-account` → 钱包即主余额，厂商路由 → 厂商余额 + 钱包补充行**）；面板/胶囊/悬停提示为**液态玻璃**材质（与彩虹流光输入框同一配方） |
| 7 | 余额供应商配置面板 `BalanceSettings` | Web 配置弹窗 | `@dsh-plugins/balance` | `widgets.config`（管理器「配置」弹窗） | 管理插件自身 Config 条目（settings 命名空间 = profile 条目原始 id `balance`）的 `bindings` volatile 字段——用户绑定（provider/vendor/凭据/baseURL） |
| 8 | `BalanceController` + `useBalance` | 客户端数据层 | `@dsh-plugins/balance` | 注入 hook | 跟随当前 session + model，固定 30s 轮询刷新，暴露 `refresh()`；每轮另经 `remote:account`（延迟绑定，0.2.1；cordis 4.3 关联服务键语法）读取官方账号充值 + 赠送钱包，按币种折算成合成行（`account-balance.ts`） |
| 9 | balance 视图 store | 客户端状态 | `@dsh-plugins/balance` | 注入 store | 缩放 / 吸附 / 折叠视图状态（`createBalanceViewStore`） |
| 10 | 字典 NS `balance` | 客户端 i18n | `@dsh-plugins/balance` | client locale | zh / en 双语文案 |
| 11 | Token 暴击挂件 `TokenCritWidget` | Web 挂件 | `@dsh-plugins/client-ui-token-crit` | `shell.overlay`（order 50） | 透明可拖动/缩放的 token 用量计数器 + 暴击动效 + 设置面板；**0.2.1 另注册 `shell.bottom`**（priority 1）底部通栏 `BottomMeter`——当前会话词元总量 + 输入/缓存/输出拆分，默认关、设置面板可开，官方 inspector 占位时自动让位；**0.3.0 新增原生会话面板分栏 `SessionPanelSection`**（`conversation.session.panel.section`，id `token-crit-usage`，order 110）：累计用量 / 上下文占用 gauge / 缓存命中率，跟随应用语言、明暗主题与减弱动效；在「小组件」管理页关闭时同步隐藏，停靠卡片容器时保留 |
| 12 | 会话监控看板 `SessionMonitorWidget` | Web 挂件 | `@dsh-plugins/client-ui-session-monitor` | `shell.overlay`（order 90） | 列出运行中/空闲/本轮完成的会话（子代理默认过滤、可配置时间范围默认 1h），完成一轮主动弹提醒（按状态配色：完成/待处理/出错/中止/阻塞/token 上限等，可自动消失或需确认），点击行一键跳转；**任务进度显示**（有任务在执行的会话带动画进度条 + 「第 N 轮 · 正在执行 <工具>」/子代理/后台任务标签，**多种活动并存时颜色与标签轮换**，工具与轮次由 Host 半折叠；**目标模式会话升级为确定进度条**「目标 第 X/Y 轮」，读 `projectionValues.goal` 实时百分比）；**行内 `cwd` chip**（0.2.1 `workingDirectory` 投影，basename + 全路径 tooltip，排在**会话标题后面**）；**行内 `formatStatus` 诊断 chip**（0.2.1：`migration-required` 显示琥珀色「格式待迁移」，tooltip 说明打开即迁移）；**红色 inbox 徽标**（头部 + 收起胶囊，5s 轮询 `/notifications`，**只计主会话回合结束**——`done`/`error`/`blocked`/`max-tokens`/`aborted`/`interrupted` 未读记录，子代理完成/审批/提问等不算红点但仍在待处理列表；点击跳最新一条并把**该会话的全部未读已读**；**点击任意会话行也会已读该会话**，红点同步扣减）；可收起为胶囊、拖右下角缩放、**拖左下角调整面板宽度**（`dsh.smon.width`，220–720px，右边缘固定）；面板/胶囊/提醒条为**液态玻璃**材质（与彩虹流光输入框同一配方） |
| 13 | 会话监控 Host 半 + 状态路由 + 通知 inbox | Host 插件 + Web 路由 | `@dsh-plugins/client-ui-session-monitor` | `/_dsh/session-monitor/status` 等 9 条路由 | 监听 `turn/end` 记录结束原因（completed/aborted/blocked/error/max-tokens/interrupted）+ **`tool/call`→`tool/result` 折叠每会话执行中的工具**（`tools` 表）+ 累计轮次（`rounds` 表）+ **0.2.1 持久 job 事件折叠**（`job/registered` / `job/settled` → 快照行 `jobs { running, failed }`），浏览器半 3s 轮询取回；另把会话事件折叠为**持久化通知 inbox**（审批/回答/计划/出错/阻塞/token 上限/完成一轮/子代理完成/**后台任务失败 `job-failed`** 等，已读状态存 Host，桌面与网页共享） |
| 14 | 会话监控配置面板 `SessionSettings` | Web 配置弹窗 | `@dsh-plugins/client-ui-session-monitor` | `widgets.config`（管理器「配置」弹窗） | 提醒开关/关闭方式/秒数/音效/提醒范围与列表显示选项 + **「桌面端会话监控」开关**（默认关，打开时经 `dsh-smon://` 拉起桌面应用并开始监控，关闭后桌面挂件暂停），localStorage 持久化；**按环境过滤（组件 31）**：Tauri 挂件专属的三项（该开关 + 桌面 inbox 的「处理后自动已读」「打开时自动全部已读」）只在 **web** 环境渲染（该挂件只与网页版部署 127.0.0.1:3080 通信），官方 Electron 桌面端**整段「桌面」区只留说明文案**（窗口即看板，后台提醒用「浏览器通知」）；`Notification` / WebAudio 缺席时对应的「浏览器通知」「提示音」行整行省略，不留永远打不开的开关 |
| 15 | 卡片容器 `CardContainerWidget` | Web 挂件 | `@dsh-plugins/client-ui-card-container` | `shell.overlay`（order 20） | 浮动容器面板：**多分组**（顶部分组标签 + ⋯ 管理菜单），托盘列出可停靠挂件，拖入网格即停靠（影子条目隐藏浮窗）、渲染紧凑卡片视图；卡片**实时换位**（ghost 跟随 + 其余让位，拖出网格=移出）、键盘可达（Enter/空格移出、方向键排序）、触屏常显、列数可配、状态持久化；面板/卡片/胶囊/分组菜单为**液态玻璃**材质（与彩虹流光输入框同一配方） |
| 16 | 卡片容器控制器 `CardContainerController` | 客户端数据层 | `@dsh-plugins/client-ui-card-container` | 注入 hook | 多分组停靠（groups/active 持久化，旧单列表自动迁移）+ 可用托盘投影，注册/释放 priority -2 停靠影子，针对 overlay 台账自我修复；**自身在「小组件」tab 被关闭时用组件 32 的探针判定并释放全部停靠影子**（挂件恢复浮动，重新启用按持久化顺序恢复） |
| 17 | 卡片视图 | Web 卡片视图 | `@dsh-plugins/client-ui-token-crit` / `client-ui-session-monitor` / `balance` | `widgets.card`（容器声明子槽，**容器无内置卡片**） | **token-crit、session-monitor、balance 各自注册自己的紧凑卡片**（priority 0：token 用量 / 忙碌会话数 / 实时余额，见各自包源码）；**标准接入规范**（`WidgetCardProps` + 槽级注入面 `CardSlotInject`，见 WIDGET-DEVELOPMENT.md §2.5）：挂件自己注册进 `widgets.card`（id = shell.overlay id、priority 默认 0、显示名优先读 shell.overlay 的 label）即渲染，不注册则用占位卡；卡片可声明**规格**（静态 `spec`：small 1 列 / medium 2 列 / large 整行） |
| 18 | 卡片容器配置面板 `CardContainerSettings` | Web 配置弹窗 | `@dsh-plugins/client-ui-card-container` | `widgets.config`（管理器「配置」弹窗）+ `plugins.row.config`（bundle 行配置页，0.2.1） | 列数（自适应/2/3/4）+ 清空停靠/重置，localStorage 持久化 |
| 19 | 安装 bundle | 分发层 | `@dsh-plugins/dsh-widgets-plugin` | `cordis.patch.yml` | 一次插入 6 个插件，一键挂载全部组件 |
| 20 | 小组件管理 tab `WidgetsPluginsTab` | 「插件」页 tab | `@dsh-plugins/client-ui-widget-manager` | `plugins.tab`（order 50；同一注册声明子槽 `widgets.config`） | 官方「插件」页的「小组件」tab，实时列出小组件，支持「添加/关闭/移出容器」，并为带配置的挂件提供行上的「配置」弹窗；**未安装挂件提供「安装指引」弹窗**（装包命令 + `cordis.yml`/`cordis.patch.yml` 挂载行 + 重启提示，**按环境只显示适用的一套（组件 31）**：Web = web profile + 重启 `dsh web`；官方桌面端 = 固定 desktop profile/应用内「插件」页 + 完全退出重开）；**支持非 overlay 组件**（`configOnly`，如 rainbow-flow——启用/停用经 window 事件桥控制其自身开关 store，与工具栏圆点双向同步）；顶部深链 bundle 详情页。**设置里不再有小组件管理入口**（`settings.section` 注册已删除） |
| 21 | 会话监控桌面快照路由 | Host Web 路由 | `@dsh-plugins/client-ui-session-monitor` | `/_dsh/session-monitor/sessions` | 把实时会话存储 + 持久化冷会话折叠成紧凑 JSON 行（running/title/pending/子代理计数/cwd/jobs/formatStatus 等），`tools`/`rounds` 与行级 `goal`（`goal/change` 折叠）同车返回（桌面挂件任务/目标进度条数据），桌面挂件 2s 轮询；**0.2.1 持久化 API 兼容**：`list()` 快照形状 + `open().read()` body 读取（旧 `readFrom` 亦可） |
| 22 | 会话监控独立挂件页 | Host 托管的独立 Web 页 | `@dsh-plugins/client-ui-session-monitor` | `/_dsh/session-monitor/widget` | 自包含 HTML（无框架）：**「待处理」通知列表（主视图，红点只计主会话回合结束 + 处理/忽略/全部已读 + 级别开关）+ 「会话」列表副 Tab**（行内 cwd / 后×N / 失败 / **格式待迁移** chip）+ 完成一轮 toast + 置顶/隐藏/设置，供桌面壳加载 |
| 23 | 会话监控桌面悬浮窗壳（可选） | 桌面应用（Tauri 2） | `desktop/dsh-session-desktop` | Windows 桌面 | 无边框/透明/置顶/无任务栏小窗 + 托盘（显示/退出），加载挂件页；启动时探测本机 web 服务、外部导航交系统浏览器。**官方 Electron 桌面端出现之前自建，与官方桌面端互不影响**：官方桌面端里看板就在主窗口内，该壳只在「要一块独立于 Harness 窗口的常驻置顶小窗」时才有意义 |
| 24 | 彩虹流光 `RainbowFlowGlow` | Web 输入框装饰 | `@dsh-plugins/client-ui-rainbow-flow` | `conversation.input.left`（order 99） | **整个输入框通透玻璃 + 呼吸彩虹光晕（无边框）**：开关开启时输入卡变**通透玻璃**面板（**两段白色玻璃渐变**（淡光穿过玻璃）+ 卡片 `::before` **轻磨砂层 `blur(5px) saturate(1.35)`**——轻模糊让背后内容清晰、强增饱和让背后色彩透出发光；**上下边缘各一条 1px 细反光线**（box-shadow inset，顶部亮 0.40 / 底部柔 0.26）让玻璃边缘有存在感、无大片高光弧，`--rf-glass-*` token 主题感知亮/暗两套调色板，伪元素方案避免破坏 fixed Tooltip）——**无可见环带/边框**，唯一边缘装饰是 **一圈贴合卡片圆角的彩虹柔光**（**16 方向 box-shadow + `mix-blend-mode: screen` 加色混合**——每方向一个纯彩虹色相（间隔 22.5°、完整色轮：红→橙→黄→绿→青→蓝→紫→粉，两两之间有中间色），小偏移 7px + 宽 blur 34px 让每个色相与左右相邻色都重叠成**平滑连续彩虹渐变（完全无分段）**（普通堆叠会混成单色脏团）；box-shadow 天然在**元素外侧**（卡片内部完全干净、输入框从不被染色）且**跟随 `border-radius`**（光晕沿卡片圆角弯折，mask 挖环做不到会切直角）；**发光层精确对齐卡片边缘**（`.glow` inset 5px = flow 外扩量，border-radius 22px = 卡片圆角 27−5，阴影峰值正好落在卡片边缘上）；**所有阴影 spread 0**（正 spread 会在边缘切出全强度核心 = 可见的「内部轮廓」亮线；spread 0 让 blur 承担全部衰减、峰值在边缘向内外双向渐变）+ **柔和 inset 内发光**（读起来像**卡片本身发光**）；screen 混合让颜色在深色页面上保持亮丽鲜明（普通混合会塌成暗影）；亮色主题回退 normal 混合 + 低 alpha），**像呼吸一样脉动**：rAF 循环积分呼吸相位，每帧只写两层（暖彩虹 `.glow` + 冷蓝紫 `.glowCool`）的 **opacity（0.18↔0.38 纯明暗呼吸）**——**刻意不用 scale**（缩放会让发光层边缘脱离未缩放的卡片、峰值时重新露出内部轮廓；光晕层始终钉在卡片边缘，2.1 倍亮度落差表现「光随呼吸扩张」）——合成器友好（静态 box-shadow 层只栅格化一次，**无重栅格化**），呼吸频率由 token 速率驱动（5s↔1s，指数缓动平滑过渡、相位不跳）；**另加 CSS `hue-rotate` 色相缓慢流动**（48s/圈：8 方向位置不变、每个色相漂移成下一个——红→橙→黄→…→粉→红，几何不动；`prefers-reduced-motion` 冻结）；**心情感知色调 = 双层交叉淡化**（思考/工具调用时 mood 因子缓动到 1，opacity 从暖层移到冷层——纯 opacity 动画）；**不支持 `mix-blend-mode: screen` 的浏览器回退普通混合**（变暗但完整） |
| 25 | 彩虹流光开关 `RainbowFlowToggle` | Web 输入框控制 | `@dsh-plugins/client-ui-rainbow-flow` | `conversation.input.left`（order 100） | 输入框工具行左端液态玻璃质感彩虹小圆点开关（半透明渐变 + blur + 高光，开/关持久化 localStorage），右上角状态点随会话运行变绿 |
| 26 | 发送/停止按钮美化 `RainbowFlowSend` | Web 输入框控制 | `@dsh-plugins/client-ui-rainbow-flow` | `conversation.input.right`（order 150） | 对输入框主操作发送/停止按钮做**液态玻璃**图标美化 + 动态效果：`conversation.input.right` 探针把按钮有效状态镜像到输入卡 `data-rf-send`，全局样式表给按钮做半透明玻璃面板（白色渐变 + backdrop blur + 顶部高光）透出柔和彩虹 + 细玻璃描边——空闲有草稿时呼吸光晕、运行中彩虹旋转 + 扩散雷达脉冲环；与开关共用开关状态、禁用态不生效、`prefers-reduced-motion` 冻结动画；选择器锚定 `[data-composer-card]` + `_primary` 后缀，harness 升级后仍生效 |
| 27 | 彩虹流光配置面板 `RainbowFlowSettings` | Web 配置弹窗 | `@dsh-plugins/client-ui-rainbow-flow` | `widgets.config`（管理器「配置」弹窗） | 可调**透明度**（40/70/100%）、**速度灵敏度**（0.5×/1×/1.5×）、**思考冷色调开关**、**命令按类别上色开关**（`commandColor`，默认开）、**最新行动彩虹扫字开关**（`commandSweep`，默认开）+ `plugins.row.config`（bundle 行配置页，0.2.1）；另含**命令文字颜色**——**每类命令**（shell/read/search/write/edit/code/web/ask/plan/task/memory/think/other）一个取色器 + 单行恢复默认，写入 `--rf-tool-*` CSS 变量经 store 持久化到 localStorage（`dsh.rnglow.settings`），已挂载的光环与已上色的命令卡实时生效 |
| 28 | 彩虹流光设置 store `settings.ts` | 客户端状态 | `@dsh-plugins/client-ui-rainbow-flow` | 注入 store | 透明度/速度/冷色调/命令按类别上色（`commandColor`）/最新行动彩虹扫字（`commandSweep`）/命令颜色（`toolColors`，每类一色）的读取/保存/订阅（uSES），与配置面板和光环共享；**启用/停用经 window 事件桥与「小组件」tab 双向同步**（`dsh.rnglow.manager-toggle` / `enabled-change`，与工具栏圆点同一开关 store）；另含**心情感知色调 = 双层交叉淡化**（思考/工具调用时 mood 因子缓动到 1，暖层→冷层 opacity 纯动画）、**reduced-motion 单帧静态**、**IntersectionObserver 视口外停 rAF**、**零重栅格化**（静态 box-shadow 层只栅格化一次） |
| 29 | 彩虹流光命令卡上色 `toolAccent` | Web 输入框装饰（会话记录命令卡） | `@dsh-plugins/client-ui-rainbow-flow` | 非插槽（`MutationObserver` + `[data-tool]`/`[data-variant="bash"]`/`[data-variant="think"]` 装饰） | 会话记录里模型每个**工具调用（命令）卡片**按工具名启发式分类（shell/read/search/write/edit/code/web/ask/plan/task/memory/other，另 **「Think」思考推理行** `data-variant="think"` 归入 `think` 淡紫类别）：卡片左侧亮起**对应颜色边条**，**相关文字也按类别上色**——**标题用主题感知渐变**（`background-clip: text`）、**前导图标**类别色、**摘要**柔和色调、**读/写/编辑类文件的路径链接（`_fileLink`）**用纯类别色（悬停显示类别名）；读卡片稳定 `data-tool` 属性（**shell 卡是例外**：它由专用卡片组件渲染，只带 `data-variant="bash"`、没有 `data-tool`，故按变体归入 `shell`）→ `classify.ts` 分类 → `data-rf-tool-cat` 属性 + `ToolAccent.css` 上色；**不重渲染卡片、不改产品 DOM**，harness 升级后仍生效（文字按 CSS-module 本地名后缀 `_title`/`_leading`/`_summary` 选中，同发送按钮 `_primary`），未知工具归入"命令"默认色（**读取/规划/编辑**三个家族的边界用 `(_|$)` 而非 `\b`，因此 `read_image`/`str_replace_editor` 会落到本家族；**任务类**（`todo_write`/目标/`schedule_*`/`team_task_*`/`job_*`/`workflow`/`ralph`）统一归入新增的 **task（任务）** 类别，不再落默认色；智能体/团队协作类如 `subagent`/`send_message`/`wait_agent`、以及 `present`/`skill`/`lsp` 按设计仍为默认色。**可见性前提**：行是否可见由工作详情模式决定——`compact`/`standard`（0.1.7 默认）收起每一轮的过程分组，需**展开分组**才可见；`detailed`（0.2.0 默认）只收起已结束轮次，运行中可见；`verbose` 从不折叠。装饰器从不给隐藏行上色）；斜杠命令卡（`conversation.chat.commandview` 的 `GenericCommandCard`，`data-variant="others"`、无 `data-tool`）**不在**上色范围；**每类颜色可按用户配置自定义**（把设置里的 `toolColors` 写成 `<html>` 内联 `--rf-tool-*`，覆盖样式表 `:root` 默认，实时生效）；**折叠父行也上色**（命令行被过程分组收起后 harness 显示两条父行之一：分组标题行 / 已结束轮次的整轮控制行；二者都不是命令行，故 `applyFoldAccents` 分别盖 `data-rf-group-cat` / `data-rf-turn-cat` + 内联 `--rf-tool-accent`，取「其隐藏的最新子命令」类别，图标/文字继承该色；关掉上色开关即移除；最新行动被折叠隐藏时扫字转标该父行 `data-rf-latest-fold`，并与行标记同规则地在正文回复出现后熄灭；不给更旧的可见行打标）；**最新行动（命令/思考）被彩虹扫过（正文除外）**（会话里**最新的一条**——工具卡、shell 卡或 `data-variant="think"` 思考行，`setLatest` 在 `ROW_SELECTOR` 并集里取最晚标 `data-rf-latest`——其 `_title`/`_summary`/`_fileLink` 被**流动的彩虹渐变**（`background-clip: text`）扫过每个字符，输出正文不参与；**跟随最新行动持续**（read/edit 等秒完的命令也亮，不依赖 running），直到**其后出现正文回复**（只按 flow-item 结构判定，0.1.7 下沿嵌套 `[data-chat-flow]` 层级向上找整组之后的正文；被过程折叠策略 `hidden` 的隐藏行不标、隐藏正文不算，不误判 composer）才熄灭）——纯 CSS、不重渲染 DOM、`prefers-reduced-motion` 冻结；**受 `commandSweep` 开关控制**，经本模块写成 `<html>` 的 `data-rf-sweep='on'|'off'` 门控）；命令上色本身**受 `commandColor` 开关控制**（关掉时本模块停止打标签并清除已有 `data-rf-tool-cat`/`title`，命令卡恢复原厂外观；两者均独立于输入框光晕开关） |

| 30 | 桌面端顶栏避让 `overlay-inset.ts` | 客户端工具模块（每包一份） | `@dsh-plugins/balance` / `client-ui-token-crit` / `client-ui-session-monitor` / `client-ui-card-container` | 浮窗定位计算 | 读 `<html>` 上壳公布的 `--dsh-frame-top-clearance`（macOS 48px 红绿灯+窗口控件 / Windows 40px 标题条，后者整条是窗口拖动带），把浮窗「顶边」下界取 `max(传入边距, 该带 + 20)`；无该变量（网页端）时原样返回传入边距。**balance 在角停靠样式、拖动钳制、持久化位置钳制、吸附判定四处调用**（停靠传 `DOCK_INSET`、钳制/吸附传 `0`），token-crit 两处（拖动钳制 + 设置面板定位）、session-monitor 与 card-container 各一处（拖动钳制）；**刻意不用壳的 `--dsh-frame-overlay-top`**（全屏降到 20px，会压到全屏仍在的 Windows 标题条菜单 / macOS 折叠侧栏控件）；按平台标记+标题条标记缓存，避免每 pointermove 读 computed style。四份拷贝由 `scripts/build.mjs` 断言逐字节一致 |
| 31 | 宿主环境判定 `environment.ts` | 客户端工具模块（每包一份） | `@dsh-plugins/client-ui-session-monitor` / `client-ui-widget-manager` | 配置面板/配置页分支 | `detectEnvironment()` 返回 `web` / `official-desktop` / `tauri`（官方 Electron 壳在 `dsh-app://app/` 下暴露 `window.dshDesktop`；自建 Tauri 壳暴露 `window.__TAURI__`，只与网页版部署通信），另含能力探针 `supportsSystemNotifications()` / `supportsAudioChime()`；**只渲染当前环境能生效的配置项**——会话监控的 Tauri 三项只在 web 渲染、官方桌面端整段「桌面」区换成说明文案，小组件管理 tab 的安装指引按 web/官方桌面端切换 profile 与重启文案。两份拷贝由 `scripts/build.mjs` 断言逐字节一致 |
| 32 | 容器可用性探针 `container-dock.ts` | 客户端工具模块（每包一份） | `@dsh-plugins/client-ui-card-container` / `balance` / `client-ui-token-crit` / `client-ui-session-monitor` | 「放入容器」按钮的显隐 | `isCardContainerIn(winners)` / `isCardContainerAvailable(ctx)` 读 overlay 台账 `entriesOfSlot('shell.overlay')` 里 `card-container` 单元的胜者（`priority ≥ 0` = 容器挂载且未在「小组件」tab 被关闭）；`CardContainerAvailability`（getSnapshot + subscribe）经注册的 inject `hooks` 以 `useCardContainer` 选择器 hook 交给浮窗，**容器不可用时三个挂件的「放入容器」按钮整体不渲染**（此时 `dsh.card-container.dock` 请求是静默 no-op）；容器控制器自己也用同一个投影判断「我被关闭了 → 释放全部停靠影子」。四份拷贝由 `scripts/build.mjs` 断言逐字节一致 |

> 1–10 全部由 `@dsh-plugins/balance` 一个包、一个插件行承载（原 `balance` 缝隙 +
> `balance-vendors` + `client-ui-balance` 三个包已合并）。

---

## 2. 发布包清单

7 个包版本号保持一致（当前 **0.1.0**），全部带 `"publishConfig": { "access": "public" }`，
包间依赖一律 `workspace:*`（禁止 `link:`）。

| 包 | 版本 | 角色 | 发布内容（files） | 关键 exports | 维护来源 |
|---|---|---|---|---|---|
| `@dsh-plugins/balance` | 0.1.0 | 合并后的余额插件（Host 缝隙 + 厂商 + Web 看板） | `lib` | `.`、`./types`、`./typert`、`./remote`、`./client` | 独立维护（已废弃 harness 同步） |
| `@dsh-plugins/client-ui-token-crit` | 0.1.0 | Token 暴击挂件（浏览器端，纯 UI） | `lib` | `.`、`./client` | 独立维护 |
| `@dsh-plugins/client-ui-session-monitor` | 0.1.0 | 会话监控看板（Host 半：turn/end 原因跟踪 + 通知 inbox + 路由；浏览器端看板） | `lib` | `.`、`./client` | 独立维护 |
| `@dsh-plugins/client-ui-card-container` | 0.1.0 | 卡片容器（浏览器端，纯 UI：声明 `widgets.card` 子槽、停靠影子，**无内置卡片**） | `lib` | `.`、`./client` | 独立维护 |
| `@dsh-plugins/client-ui-rainbow-flow` | 0.1.0 | 彩虹流光（浏览器端，纯 UI：`conversation.input.left` 注册光环 + 开关） | `lib` | `.`、`./client` | 独立维护 |
| `@dsh-plugins/client-ui-widget-manager` | 0.1.0 | 小组件管理（浏览器端，纯 UI：「插件」页的「小组件」tab） | `lib` | `.`、`./client` | 独立维护 |
| `@dsh-plugins/dsh-widgets-plugin` | 0.1.0 | 可安装 bundle | `cordis.patch.yml` | `./cordis.patch.yml` | 独立维护 |

每个包的 `package.json` 还带 `dsh.client` 声明（`inject` 依赖列表 + `platform: "web"`），
浏览器产物由该声明被发现。

**展示元数据（0.2.1 起）**：7 个包都带清单 `"icon": "./icon.svg"`、`icon.svg` 文件与
`locale/{en,zh}.json`（`{"meta":{"title","description"}}`），并在 `exports` 导出
`./locale/en.json` / `./locale/zh.json`、在 `files` 里带上 `icon.svg` 与 `locale/*.json`。
0.2.1 的 Plugins 页、bundle 详情页与插件市场优先读这些字段（缺省回退包名 / 英文描述 /
默认插画）；bundle 另带 `homepage` / `keywords`（市场卡片读 homepage）。新增包必须补齐，
否则官方插件页显示裸包名。

---

## 3. 组件明细

### 3.1 合并后的余额插件（`@dsh-plugins/balance`）

- 包：`@dsh-plugins/balance`（`packages/dsh-balance`），**一个插件行**。
- Host 入口 `src/index.ts`：`name`/`inject: ['settings']`/`Config`/`apply`。
  `apply()` 依次：
  1. `new BalanceRuntime(ctx, { requestTimeoutMs })` —— 构造即经 `Service` 基类
     自注册 `ctx.balance`（绑定提供商路由，应答 `balance/query` + `balance/list` 两个
     Remote；凭据经 `ctx.credentials` 或环境变量解析；按路由折叠 trend/delta）。
  2. 注册 `PROVIDERS`（5 厂商 + 5 占位）与 New API 实例；实例地址由
     `newApiBaseURL` 配置。
  3. 按 `Config.bindings`（volatile 字段，schema 为 `bindingSchema`）注册用户绑定，并在
     `ctx.on('loader/volatile-update', …)` 时重读 `.get()` 重做注册。
  4. 挂 `/_dsh/balance/settings` Web 后端（`BalanceWebBackend`，GET 脱敏快照 /
     POST 乐观并发保存，`webServer` 缺席时跳过）。
  - 所有注册都是本 fiber 的 effect，卸载级联撤回。
- 浏览器半 `src/client/index.ts`：`inject = ['remote', 'slots', 'sessions', 'locale']`
  （**不含 `remote:balance`**——由本插件自己 `$mount` 提供；cordis 会把
  声明式 inject 沿 fiber 父链解析，而 `$mount` 的贡献在旁支 fiber，声明反而会卡死插件，
  所以挂载后经 `ctx.get('remote:balance')` 按 store 直读，不经属性解析）：
  - `await ctx.remote.$mount(TYPERT_REMOTE)` 先挂 Remote，再注册：
  - `shell.overlay`，id `balance`，order **100** → `BalanceWidget`；store =
    `createBalanceViewStore`；locale NS = `balance`；inject = `{ hooks: { balance:
    BalanceController }, refresh }`。
  - `widgets.config`，id `balance`，order **0** → `BalanceSettings`（供应商配置面板，
    注册进小组件管理声明的 `widgets.config` 子槽；管理器缺席时自动跳过）。
  - `plugins.row.config`，key **`@dsh-plugins/dsh-widgets-plugin#balance`** →
    `BalanceRowConfig`（harness 0.1.7 官方 **Plugins 页**：把同一个面板挂成该 bundle
    行的「配置」页，`view: 'summary'` 渲染 `rowConfigSummary` 一行说明、`view: 'page'`
    渲染面板本体。key = `<bundle 包名>#<行 id>`，两半都由本仓库 bundle 的 patch 固定；
    key 用 type-only import 拉入 `@deepseek-ai/dsh-client-ui-plugin-manager` 的槽契约，
    **运行时不 require 该包**。页面给的通用表单 `form` 有意不使用——本面板继续走自己的
    `/_dsh/balance/settings` 路由，凭据脱敏与 revision 保护都在那里）。
  - `BalanceController`：以 `ctx.get('remote:balance')` 为源，跟随当前会话 + 模型，
    `REFRESH_INTERVAL_MS = 30_000` 固定轮询，暴露 `refresh()`。
  - **官方 DeepSeek 账号钱包（0.2.1）**：`src/client/account-balance.ts` 把已登录
    Platform 账号的充值 + 赠送钱包折算成看板的合成行——每轮对账先读
    `ctx.get('remote:account').getBalance(clientMetadata)`（**延迟绑定**：`account`
    命名空间异步安装，故 `apply` 里另 `ctx.inject(['remote:account'], …)` 唤醒一次
    立即刷新；未登录返回 null、读取抛错都只产生 0 行，绝不影响厂商列表）。每个
    出现的币种一行：`total = 充值 + 赠送`、`toppedUp = 充值`、`granted = 赠送`，
    `vendor = 'deepseek-account'`、`provider = 'deepseek-account:<币种>'`（widget 用
    locale key `accountVendor` 本地化显示名）。钱包行的存在不依赖会话 / 模型选择
    （「无会话」「未选择模型」两态也会带上），但**单账户主余额随当前会话的模型路由
    切换**：路由为官方账号路由 `deepseek-account`（harness 官方账号模型的 provider 名，
    Host 余额表里没有对应厂商绑定）时，`accountRouteResult()` 把首条钱包投影成
    `bound: true` 的单账户结果（标题「DeepSeek 账号」）；切回厂商路由则主余额恢复为
    该厂商余额，钱包行降为下方补充行；多账户视图在该路由下把官方行标为「当前」。
    请求身份
    `{ version: 包版本, locale: 当前 UI 语言, timezoneOffsetSeconds }` 由
    `accountClientMetadata()` 生成；结构类型自持（无 type-only peer），account
    插件缺席时自动跳过。
  - **当前模型的来源**：`ctx.modelDirectories`（ui-model-selection 的
    `directoryFor(sessionId).store`，即 composer `/model` 座位显示的同一份状态）。
    该服务**不属于本插件的声明依赖**：不在 `dsh.client.inject`，也不在
    `peerDependencies`，因为它只在 web app bundle 里随 ui-model-selection 出现。
    因此 controller 收的是**延迟查找函数**（`ModelDirectoriesProvider`），
    每次绑定 / 对账重新 `ctx.get`：服务当时缺席、或会话作用域稍后才铸造，都会在
    下一次绑定或轮询（≤30s）自愈，而不会把「未选择模型」永久钉在面板上。
  - **视觉**：看板面板 / 收起胶囊 / 多账户悬停提示用**液态玻璃**材质——与
    彩虹流光输入框同一配方（165° 半透明白渐变 + `blur(5px) saturate(1.35)`
    磨砂 + 1px 边缘反光 + 柔和投影，`--bal-glass-*` token 主题感知，
    `prefers-color-scheme: light` 换浅色玻璃）。
  - 字典 NS `balance`（zh / en），经 `LocaleNamespaceMap` 类型合并声明。
- 厂商 Provider（`src/providers.ts`，均继承 `BalanceProvider`，凭据值不进日志/报错）：

| Provider 类 | 厂商 | 端点 | 默认提供商路由 | 默认凭据引用 | 币种 |
|---|---|---|---|---|---|
| `DeepSeekBalanceProvider` | deepseek | `GET https://api.deepseek.com/user/balance` | `deepseek-official` | `DEEPSEEK_API_KEY` | CNY |
| `MoonshotBalanceProvider` | moonshot | `GET https://api.moonshot.cn/v1/users/me/balance` | `moonshot` | `MOONSHOT_API_KEY` | CNY |
| `OpenRouterBalanceProvider` | openrouter | `GET https://openrouter.ai/api/v1/credits` | `openrouter` | `OPENROUTER_API_KEY` | USD |
| `SiliconFlowBalanceProvider` | siliconflow | `GET https://api.siliconflow.cn/v1/user/info` | `siliconflow` | `SILICONFLOW_API_KEY` | CNY |
| `NewApiBalanceProvider` | new-api | `GET {baseURL}/api/user/self`（quota ÷ 500000 = USD） | `new-api` | `NEW_API_KEY` | USD |

  不支持厂商占位：`UnsupportedBalanceProvider` ×5（`UNSUPPORTED_VENDORS`）——
  openai / anthropic / google（含 gemini）/ xai / mistral，查询直接拒绝，
  看板显示「无公开余额接口」而非「未绑定」。

- 配置（`Config`）：`requestTimeoutMs`（默认 10000）、`newApiBaseURL`（默认
  `http://localhost:3000`）、`bindings[]`（**volatile 字段**：`provider` + `vendor` +
  `credentialRef` 或 `credential` + 可选 `baseURL`）。
- 设置面（`src/settings.ts`）：只剩 `bindingSchema`（credential 带 `secret` role、
  credentialRef 带 `credential-ref` role）与 `BALANCE_SETTINGS_NS = 'balance'`
  （默认/回退的命名空间名；`@deepseek-ai/dsh-settings` 仅 type-only import 拉入
  `ctx.settings` 类型合并）。0.1.7 里**插件自己的 `Config` 条目就是设置命名空间**
  （`ctx.settings.register` 已删除），命名空间是 profile 条目的**原始 id**
  （`entry.options.id`，本仓库即 `balance`），不是被父级前缀化的 `Entry.id`。
- Web 后端（`src/web.ts`）：`SETTINGS_ROUTE = '/_dsh/balance/settings'`（`webServer`
  精确路由）——GET 返回脱敏快照，POST `save`（`expectedRevision` 乐观并发，留空
  凭据 = 保留原值）；写入按插件自己的原始 entry id 在 `settings.describe()` 里找条目，
  经 `settings.update(id, { bindings })`（merge；`replace` 会把其他 volatile 字段
  重置回 base）。**0.2.1 起先过认证门禁**：`src/route-trust.ts` 的
  `rejectRouteRequest()` 放行 loopback（本地壳 / Tauri 挂件页 / 探针；带反代转发头的 loopback 请求照常走 cookie 判定），其他
  authority 交给 `ctx.connection.requestRejection`（公开部署 / 反代下不可信 Host 403、
  未认证 401、带浏览器 session cookie 200）。该文件与 session-monitor 的拷贝逐字节
  一致，`pnpm build` 断言同步。
- 不发布 invariant 伴侣：0.2.1 起上游删除了 `@deepseek-ai/dsh-invariants` 与所有
  `<package>/invariant` 子路径（本仓库原空 installer 已删除，详见 AGENTS.md
  「0.2.0 → 0.2.1 的 API 迁移」）。
- 类型面：`BalanceProvider`、`BalanceRuntime`、`BalanceProviderInfo`、
  `BalanceAccountData`、`BalanceAccount`、`BalanceQueryResult`、`BalanceListResult`、
  `BalanceBindingConfig`（`./types`）、client 面 `BalanceController`、`BalancePhase`、
  `BalanceRemote`、`BalanceViewState`、`BalanceWidgetProps`、`BalanceInject`、
  `BalanceSettingsInjected`、`BalanceKey`、`createBalanceViewStore`、`ModelDirectoriesLike`、
  `ModelDirectoriesProvider`（`./client` 类型面）。
- 依赖：`zod`（精确 `4.6.6`，与 harness 的 `dsh-session-projection` pin 对齐）、
  `@deepseek-ai/schemastery`、`@deepseek-ai/dsh-settings`、
  `@deepseek-ai/cosmokit`（deps：手写 `Config` 接口要用具名引用，见 AGENTS.md）；
  `@deepseek-ai/cordis`、`@deepseek-ai/cordis-plugin-loader`（`loader/volatile-update`
  事件 + `Fiber.entry`）、`dsh-credentials`、`dsh-typert-protocol`、
  `dsh-api-remotes`、`dsh-api-session-controller`、`dsh-client-store`、
  `dsh-client-ui-renderer`、`dsh-client-ui-session`（`mainView` 标签的类型合并）、
  `dsh-client-locale`、`dsh-client-ui-layout`、
  `dsh-client-ui-plugin-manager`（type-only：官方 Plugins 页的 `plugins.row.config`
  槽契约；**运行时不 require**，故未进种子模块表也无妨）、
  `dsh-client-ui-slots`、`@dsh-plugins/client-ui-widget-manager`（type-only，peer）、
  `react`（peer）。
- 构建：Host → `lib/index.js`（ESM，外部化，esbuild）；Client → `lib/client.js`
  （ModuleLoader CJS + 内联 CSS，**Vite library mode**，与官方 deepseek-harness 的
  Web 工具链一致）。`lib/types/**`
  由 `pnpm build` 的 tsc 步骤重新生成（`tsconfig.build.json`，改写 `.ts` 相对
  引用为 `.js`）；`lib/typert.*` 为 typert codegen 产物，**已提交进 git**
  （仓库无 codegen 工具，无法重建），`pnpm build` 不重建但会校验其存在。

### 3.2 Token 暴击挂件（`client-ui-token-crit`）

- 包：`@dsh-plugins/client-ui-token-crit`（`packages/dsh-client-ui-token-crit`），**纯 UI**。
- Host 半（`src/index.ts`）：空 apply（surface 占位）。
- Client 半（`src/client/index.ts`）：`inject = ['slots', 'locale']`，注册
  `shell.overlay`，id `token-crit`，order **50** → `TokenCritWidget`。
  **0.2.1 另注册 `shell.bottom`**（`priority: 1`，无 `id`）→ `BottomMeter`：root 作用域
  的底部通栏状态栏，显示当前会话词元总量 + 输入/缓存/输出拆分；默认**关**（设置面板
  「底部状态栏」，持久化到 `dsh.tcrit.settings` 的 `bottomBar`），关闭或无当前会话时
  渲染 `null`（槽空 = 不占高度）。`priority` 必须是 **1**：`shell.bottom` 是 single 槽，
  官方实验性 inspector 以默认 0 占同一 cell，同 priority 二次注册会抛错；1 让 inspector
  在时遮蔽本栏（优雅降级）。`BottomMeter` 与徽标不共享 React 树，二者通过
  `./settings.ts` 的存储键 + `dsh.tcrit.settings-change` 窗口事件（外加跨标签 `storage`
  事件）同步开关与语言。
- **0.3.0 原生会话面板分栏**：`ctx.slots.inject('conversation.session.panel.section', …)`
  注册 `token-crit-usage`（order 110）→ `SessionPanelSection`；文案经 `ctx.locale` 注册
  自有 NS `token-crit-panel`（zh/en），随应用语言切换。只挂在官方会话面板
  （Chat 视图右侧，非全局浮窗、无轮询）。`TokenCritSectionVisibility` 观察
  `shell.overlay` 台账：仅有 widget-manager 的负优先级关闭影子时返回 `false`，
  `card-container` 的停靠影子不隐藏分栏；`hooks.visible` 注入后组件用 `useVisible`
   响应。面板内的三行按数据可得性出现：累计总量（四桶之和）；上下文占用（优先
   `projectedTokens`，即使为 0 也算存在，仅缺失或非法时回退 `pressureTokens`，除以
   `contextWindow`；80% 警示 / 95% 危急，含 `role="progressbar"`）；缓存命中
   （`cacheRead / (uncachedInput + cacheRead + cacheWrite)`，提示词输入非零时）。
   合法零值不算缺失：累计为 `0` 显示 `0 tok`，上下文估算为 `0` 显示 `0%` 与空进度条；
   没有 `tokenUsage` 投影或挂件被关闭则整个分栏返回 `null`。`panel-metrics.ts` 为无副作用
   计算，`SessionPanelSection.module.css` 在官方行 CSS 变量之上只补数值强调与进度条样式。
- 数据来源：标准 `useSessions` 会话投影 `tokenUsage`（uncachedInput / output /
  cacheRead / cacheWrite 分桶）——**无 Host RPC、无轮询**，运行时响应式推送。
  投影键的类型来自 `@deepseek-ai/dsh-token-meter/client`（`TokenUsageProjection`，
  另含同一族的 `contextPressure` / `contextBreakdown`）；`SessionProjectionMap`
  是可合并扩展的空接口，**必须 type-only import 拥有该键的包**才能让
  `projectionValues.tokenUsage` 有类型（这就是本包新增该 peer 的原因，替代了
  过去手写的影子接口 + `as` 断言）。挂件的 props 为
  `PropsRuntime<'shell.overlay'> & InjectFace<TokenCritInject>`（注入面只有容器可用性
  探针 `hooks.cardContainer`，`useCardContainer` 决定「放入容器」按钮是否渲染，见组件 32）、
  卡片的 props 按 `PropsRuntime<'widgets.card'>` 声明，选择器按 `SessionListState` 声明。
- 动效：滚动数字、浮动 input/output 伤害数字、粒子、连击计数、边缘泛光、可选音效；
  hover 显示设置面板（语言、数字格式/字号、标签、连击、粒子、暴击阈值/比例、音效、泛光）；
  位置与缩放写入 `localStorage`。
- 依赖：`@dsh-plugins/client-ui-card-container`（type-only，peer）；`@deepseek-ai/cordis`、
  `dsh-client-ui-renderer`、`dsh-client-ui-layout`、`dsh-client-ui-slots`、
  `dsh-api-session-controller`、`dsh-client-ui-session`、`dsh-token-meter`
  （**type-only**：投影键与 `TokenUsageProjection` 的类型来源，不在
   `dsh.client.inject` 里——读的是 Host 推送的投影值，不需要该模块先加载）、
  `@deepseek-ai/dsh-client-ui-session-panel`（**type-only**：`conversation.session.panel.section`
  槽声明）、`@deepseek-ai/dsh-client-locale`（运行时 `ctx.locale.register/bind`，也在
  `dsh.client.inject`）、`@deepseek-ai/dsh-client-ui-primitives`（client 运行时图标，外部由壳提供）、
  `react`（peer）。

### 3.3 卡片容器（`client-ui-card-container`）

- 包：`@dsh-plugins/client-ui-card-container`（`packages/dsh-client-ui-card-container`），**纯 UI**。
- Host 半（`src/index.ts`）：空 apply（surface 占位）。
- Client 半（`src/client/index.ts`）：`inject = ['slots', 'locale']`，注册
  `shell.overlay`，id `card-container`，order **20** → `CardContainerWidget`，
  并在同一注册中**声明 `widgets.card` 子槽**（list，条目 id = 挂件 id，
  容器是唯一渲染方）；再注册 `widgets.config`，id `card-container` → 配置面板。
  **0.2.1**：同一面板另注册 `plugins.row.config`（key
  `@dsh-plugins/dsh-widgets-plugin#ui-card-container`）→ 官方 Plugins 页 bundle 行的
  配置页（`view: 'summary' | 'page'`）。
- **停靠机制**（`controller.ts`，`CardContainerController`，经 inject hooks 暴露
  `useContainer`）：停靠一个挂件 = 向 `shell.overlay` 注册同 id、`priority: -2`
  的影子条目（list 槽最低优先级胜出；-2 避开 widget-manager 的 -1，同 id 同
  priority 会抛错）→ 挂件浮窗停止渲染但插件仍存活；网格用
  `renderSlot('widgets.card', {}, { only: id, fallback })` 渲染紧凑卡片。
  点 × 移出 = dispose 影子，浮窗恢复。停靠顺序持久化到 localStorage
  （`dsh-plugins.card-container.docked`）；订阅 `shell.overlay` 台账，挂件卸载
  时自动移除停靠与影子（自我修复）；**容器自身被隐藏时释放全部停靠影子**
  （挂件恢复浮动），重新启用按持久化顺序恢复——这个「我还在吗」的判断与各挂件
  「放入容器」按钮的显隐共用组件 32 的探针（`isCardContainerIn(winners)`），
  两处不会各行其是。
- **托盘**：`entriesOfSlot('shell.overlay')` 投影当前 enabled（priority ≥ 0、
  非自身、未停靠）的挂件为可停靠 chip；名称经内置映射 `widgetName` 解析（未知 id
  回退为原始 id）；chip 可 HTML5 拖拽进网格（`text/plain` id），也可点击停靠。
- **网格**：CSS grid，gap **12px**（间隔一致），列数 `auto`（auto-fill
  minmax(170px,1fr)）/ 2 / 3 / 4（设置持久化，配置变更经 window CustomEvent
  `dsh.card-container.settings-changed` 通知）；卡片可拖拽排序（`move(from,to)`）。
- **卡片视图**：`widgets.card` 为**标准、可选**的适配器契约（见
  WIDGET-DEVELOPMENT.md §2.5）——`token-crit`、`session-monitor`、`balance`
  各自在所属包的 `client` 里注册自己的紧凑卡（priority **0**：标准
  `useSessions` 或余额控制器读数据）；容器本包**无内置卡片**；无卡片视图的挂件
  走 `renderSlot` 的 fallback（通用占位卡）。
- 面板位置持久化（`dsh-plugins.card-container.pos`，默认左上 16/96），头部拖动、
  「—」收起为胶囊（显示停靠数）、tap 展开（照抄 session-monitor 的拖拽/夹紧模式）。
- **视觉**：面板表面（悬停时）/ 停靠卡片 / 收起胶囊 / 分组管理菜单 / 拖拽幽灵
  用**液态玻璃**材质——与彩虹流光输入框同一配方（165° 半透明白渐变 +
  `blur(5px) saturate(1.35)` 磨砂 + 1px 边缘反光 + 柔和投影，`--cc-glass-*`
  token 主题感知，`prefers-color-scheme: light` 换浅色玻璃）。
- 字典 NS `card-container`（zh / en），经 `LocaleNamespaceMap` 类型合并声明。
- 依赖：`@dsh-plugins/client-ui-widget-manager`（type-only，peer）；`@deepseek-ai/cordis`、
  `dsh-client-ui-renderer`、`dsh-client-ui-layout`、`dsh-client-ui-slots`、
  `dsh-client-locale`、`react`（peer）。
- 构建：Host → `lib/index.js`（ESM，外部化，空 apply）；Client → `lib/client.js`
  （ModuleLoader CJS + 内联 CSS，Vite library mode）。

### 3.4 安装 bundle（`dsh-widgets-plugin`）

- 包：`@dsh-plugins/dsh-widgets-plugin`（`bundles/dsh-widgets-plugin`）。
- `dsh.bundle.patch = ./cordis.patch.yml`；依赖 6 个 `workspace:*` 包。
- `engines.dsh = ">=0.4.0-rc.1 <0.5.0"`：0.2.1 起安装与 profile 启动先读 `engines.dsh`
  （存在时只由它决定兼容性、`peerDependencies` 被忽略），范围必须覆盖该 bundle 支持的
  全部 DSH 版本；`workspace:` 值在这里非法。
- 展示/分发元数据：`icon.svg` + `locale/{en,zh}.json`（`meta.title` = 「DSH 小组件集」/
  「DSH widgets」）、`homepage`、`keywords`——0.2.1 的 Plugins 页卡片与插件市场据此显示
  标题/描述/图标，市场索引也读 `homepage` 与 `engines.dsh`。
- `cordis.patch.yml` 插入顺序：`balance`（requestTimeoutMs / newApiBaseURL / bindings）→
  `ui-token-crit` → `ui-session-monitor` → `ui-card-container` → `ui-rainbow-flow` →
  `ui-widget-manager`。

### 3.5 小组件管理（`client-ui-widget-manager`）

- 包：`@dsh-plugins/client-ui-widget-manager`（`packages/dsh-client-ui-widget-manager`），**纯 UI**。
- Host 半（`src/index.ts`）：空 apply（surface 占位）。
- Client 半（`src/client/index.ts`）：`inject = ['slots', 'locale']`，注册
  `plugins.tab`（id `widgets`，order **50**，label「小组件」）→ `WidgetsPluginsTab`：
  官方「插件」页的「小组件」tab，复用同一个控制器列表（启用/停用/移出容器 +
  行上的「配置」与「安装指引」），顶部按钮经 tab owner props 的
  `openPackage('@dsh-plugins/dsh-widgets-plugin')` 深链到 bundle 详情页。同一注册
  **声明 `widgets.config` 子槽**（list，条目 id = 挂件 id）——它是该槽的唯一声明者。
  **小组件管理只存在于这个 tab**：`settings.section`（原 id `widgets`、order 10）的注册
  已删除，设置里不再有任何小组件管理入口。
- 列表数据：`WidgetManagerController` 订阅 `shell.overlay` 与 `widgets.config` 台账
  （`ctx.slots.subscribe` + `entries`），结合内置目录（`widgets.ts`：balance /
  token-crit / session-monitor / card-container / **rainbow-flow**）投影每行的
  「已启用 / 已关闭 / 未安装」状态；`hasConfig` 由 `widgets.config`
  的实时注册推导。**目录中余额看板的 `packageName` 是 `@dsh-plugins/balance`**；
  **`WidgetDescriptor.installRowId`**（默认回退到 overlay `id`）记录 bundle 挂载行
  用的行 id（如 `ui-token-crit` ≠ `token-crit`），供安装指引弹窗拼挂载片段。
  **非 overlay 组件支持**（`WidgetDescriptor.configOnly`，如 rainbow-flow——
  它注册 `conversation.input.left`/`widgets.config` 而非 `shell.overlay`）：
  此类组件同样提供**启用/停用**（经 window 事件桥 `dsh.rnglow.manager-toggle`
  控制其自身开关 store，与工具栏圆点双向同步——`dsh.rnglow.enabled-change`
  事件回传状态），以及「配置」按钮；不参与 overlay 影子机制。
  **只投影本仓库目录内的 id**（`isOwnWidgetId`，`controller.ts`）：`shell.overlay` 是
  共享槽，0.1.7 起官方自己也往里注册浮层（`shortcuts` = 快捷键速查、
  `workspace.session-rename` / `workspace.session-archive` / `workspace.row-toast`、
  `chat.quota-notice`、`schedule.delete-toast`、`account.platform-page`、
  `desktop-onboarding`）。影子机制对任何 list id 都生效，所以整账本投影既会把官方浮层
  标成「未知来源挂件」，也会让一次误点隐藏官方 UI。加载与每次 reconcile 都会**释放非目录
  id**（撤影条 + 从 `localStorage` 的禁用集合里删掉），旧版本误停用的官方浮层因此自动恢复。
  归属只能按目录判断：`StoredEntry.registrant` 是**可选、由注册方自填**的诊断标签（ui-slots
  只用它拼「registered by …」错误提示，我方挂件注册时也不填），既不是包名也非必填。
- **安装指引弹窗**：目录里存在但未挂载（`registered: false`）的小组件，行上显示
  「安装指引」按钮（原为禁用的「添加」），点击弹出三步指引——`dsh plugin
  --profile <name> add <package>` 装包命令、`- insert:` 挂载行片段（用
  `installRowId`，附「直接写 cordis.yml 去掉包装」的说明）、重启 `dsh web` 提示；
  挂件一旦真正挂载弹窗自动关闭（`registered` 翻转即关）。
- **关闭（禁用）机制**：向 `shell.overlay` 注册同 `id`、`priority: -1` 的影子条目
  （list 槽单元渲染最低优先级胜者，ui-slots 影子机制）——挂件条目仍存活但不渲染；
  影子条目打 `registrant: "widget-manager"` 标记，随插件 fiber 卸载级联清理。
- **添加（启用）机制**：dispose 影子条目，挂件恢复渲染。
- **配置弹窗**：每行在「已启用且有配置面板」时显示**配置**按钮；点击后用
  `renderSlot('widgets.config', {}, { only: 挂件id })` 在独立弹窗中渲染挂件自己的
  配置组件（如 `BalanceSettings`）；挂件被关闭时配置按钮随之隐藏。
- 持久化：禁用 id 列表写 `localStorage`（`dsh-plugins.widget-manager.disabled`），
  启动与台账变化时自动对账。
- 字典 NS `widgets`（zh / en），经 `LocaleNamespaceMap` 类型合并声明。

### 3.6 会话监控看板（`client-ui-session-monitor`）

- 包：`@dsh-plugins/client-ui-session-monitor`（`packages/dsh-client-ui-session-monitor`），
  **Host 半 + 浏览器半**（双半插件行）。
- Host 半（`src/index.ts`）：监听 `session/event` 过滤 `turn/end`，`TurnEndStore`
  维护 per-session 结束原因表（`reason.kind`：completed / aborted / blocked /
  error / max-tokens / interrupted，插入序 LRU 上限 100、TTL 5 分钟），
  `session/disposed` 清理；另维护**通知 inbox**（`src/desktop-notifications.ts`，
  `NotificationStore`：环形缓冲上限 200、已读/已解决 7 天归档，幂等键
  `(sessionId, kind, round)`，持久化到插件自身 Config 条目的 `inbox` volatile 字段，
  普通变更 1s debounce 落盘，**ack/resolve 这类终止性变更立即落盘**，卸载时再做一次
  尽力而为的 flush 兜底）——事件源：`turn/end`（reason→kind，round 取
  `event.data.turn`）、`approval/asked` / `approval/decided`（resolve）、
  `session/title`（P2 标题变更）、`session/created`（P2 新会话，子代理跳过）、
  子代理最后回合结束（turn 深度归零 → 父会话 `subagent` 通知）、**host 工具调用
  检测 question/plan-review**（`ask_user_question` / `exit_plan_mode` 的
  `tool/call` → `tool/result` 即等待生命周期，纯桌面可见）+ 网页 relay 幂等备份 +
  **0.2.1 失败后台任务**（`job/settled` 且 `status === 'failed'` → `job-failed`；按
  `jobId` 幂等，子代理会话跳过——job 结算不保证在 teardown 时落地，未结算按 running 计）。
  **`tool/result` 的 call id 在结果消息里**（`data.message.source.callId`，镜像
  `toolCallId`；事件数据本身没有 `callId`）——`closedCallId()` 按此匹配，否则等待记录
  只能拖到回合结束才消解。
- **`sessionMonitorTurnEnd` 会话投影**（`src/turn-end-projection.ts` +
  `src/turn-end-types.ts`，**与上面的内存表并行**）：把同一件事实（最新一次
  `turn/end` 的 `{ reason, at, round }`）改成注册进 harness 的
  `ctx.sessionProjections`，于是订阅、按会话水位缓存、持久化检查点
  （`(sessionId, key, ver, seq, val)`，重启后仍在、冷会话也能读）与客户端变更
  通知都由框架负责；`wire` 视图让它随
  `SessionSummary.projectionValues.sessionMonitorTurnEnd` 直达每个浏览器客户端，
  网页半因此**不必再轮询 `status`**（该路由保留给桌面壳页面，也作为未组合
  `dsh-session-projection` 时的回退）。两处**有意**的语义差异：`round` 是**日志
  累计**的 `turn/end` 次数（不是 Host 启动后从 0 起的计数），且进程没见过的会话
  也有值；改状态形状或折叠语义时必须递增 `stateVersion`。类型面拆到
  `turn-end-types.ts`（只 type-only 引 `dsh-session-projection/types`），Host 侧
  单元才引 zod 与注册表——客户端 bundle 因此不含该模块、也不内联 zod（已验证）。
  注册用 `ctx.inject(['sessionProjections'], …)` 可选挂载，注册随 fiber 卸载撤销。
- Host 半的路由挂载：经 `ctx.inject(['webServer', 'sessions', 'settings'])`
  可选挂载九条路由（webServer 缺席时跳过；`sessions`/`settings` 不注入会抛
  "cannot get property without inject"——踩过）。九条路由全部经 `guardedRoute` 注册、
  先过 `rejectRouteRequest()`（`src/route-trust.ts`，与 balance 的拷贝逐字节一致、
  `pnpm build` 断言同步）：loopback 放行（本地壳 / Tauri 挂件页 / 探针；带反代转发头的 loopback 请求照常走 cookie 判定），其他
  authority 走 `ctx.connection.requestRejection`——0.2.1 公开部署/反代下匿名请求
  因此读不到会话标题与 inbox（不可信 Host 403、未认证 401、带浏览器 cookie 200）：
  - `/_dsh/session-monitor/status`（GET → `{ ok, value: { sessions: { id: {
    reason, at, round } }, tools: { id: { name, at } }, rounds: { id: count } } }`）：
    `sessions` = turn/end 原因表；`tools` = 每会话**当前正在执行的模型工具**（Host 从
    `tool/call` → `tool/result` 事件折叠，回合结束时清空，取最新打开的调用；每次读取
    再用 `ctx.agents` 自愈一遍——Agent 已不在运行的会话，其 in-flight 记录当场剔除，
    异常结束的回合不会留下永远挂着的「正在执行 X」）；
    `rounds` = 每会话**累计完成轮次**（不 TTL 裁剪，供「第 N 轮」进度文案算进行中
    轮次 = count + 1，长回合也准确）；
  - `/_dsh/session-monitor/sessions`（GET → `{ ok, value: buildDesktopSnapshot() }`）：
    **桌面快照**——`src/desktop-snapshot.ts` 把实时会话存储折叠成紧凑 JSON 行：
    `sessionId / title / running / blank / updatedAt / lastActive / origin /
    parentSessionId / pending / subagents / cwd / jobs / archived`（`tools` / `rounds` 随快照同车返回，
    供桌面挂件的任务进度条使用；`goal/change` 事件折叠为行级 `goal`
    `{ phase, maxGoalRounds, roundsStarted }`，供目标确定进度条）。除 `archived`
    外的字段全部从 `ctx.sessions.list()` +
    事件日志推导，**零新增 peer 依赖**（`archived` 读 `ctx.workspaceRegistry`，未组合该
    服务时整行为缺席）：`running` = 最后一个 turn 边界事件
    （`turn/start` 开、`turn/end` 关）；`title` = 最后一个 `session/title` 事件；
    `pending` = 最后一条审批审计事件（`approval/asked` 无配对的
    `approval/decided`，question/plan-review 属客户端瞬时态不入日志故缺席）；
    `subagents` = `origin==='subagent' && running && parentSessionId===本会话` 的
    实时计数（与浏览器挂件「子×N」语义一致）；`archived` = 该会话在
    `ctx.workspaceRegistry.archivedSessionIds` 里（归档不是会话事实，故在折叠完成的
    行上打标；桌面挂件页据此隐藏，且归档行不再触发完成提醒）；路由带 try/catch，失败回 500 +
    错误栈（便于排障）。全部路由均带宽松 CORS（`Access-Control-Allow-Origin: *`
    ——桌面壳的 `tauri://localhost` 启动探测页需要跨源探测）；
  - `/_dsh/session-monitor/settings`（GET 快照 / POST 合并）：**共享设置存储**——
    它是插件**自身 Config 条目的 `settings` volatile 字段**（`src/desktop-settings.ts`
    导出 `MONITOR_SETTINGS_FIELD = 'settings'` + `MonitorSettingsSchema`，镜像客户端
    `MonitorSettings` 全 12 字段，默认值与网页版 `DEFAULT_SETTINGS` 一致）。
    命名空间是 profile 条目的原始 id（本仓库即 `ui-session-monitor`）；
    `MONITOR_SETTINGS_NS = 'ui-session-monitor'` 是同值的默认/回退名（必须与 patch 里的
    `- id:` 一致，写错只会响亮失败）。写入走 `ctx.settings.update(ns, { settings })`
    （merge，不动同条目的 `inbox` 字段），持久化进 profile patch。桌面挂件直读直写；
    网页客户端半镜像同步（见下）。
    **乐观并发（可选）**：GET 在 `X-DSH-Settings-Revision` 头里返回该条目当前 revision，
    POST 带上同一个头即声明「我基于这个版本」，落后就返回 `409 settings-conflict`
    （错误体 `code: 'settings-conflict'`）而不是覆盖别人的写入；不带该头的 POST 保持
    历史的 last-write-wins（桌面端依赖这一行为）。网页半只在**自己改动的键**上断言
    （delta POST），冲突时重取最新状态再把 delta 叠上去，因此多标签/桌面并发时双方的
    改动都能保留。
  - `/_dsh/session-monitor/jump`（GET / POST）：**桌面→网页跳转队列**——单槽
    `{ sessionId, at, consumed }`、30s TTL；POST `{sessionId}` 入队、POST
    `{consume:true}` 标记已消费、POST `{ping:true}` Web 端存活心跳（返回
    `webAlive`），GET 返回当前状态。桌面端点行先入队，客户端半消费，桌面端
    轮询到 `consumed` 才不回退浏览器。
  - `/_dsh/session-monitor/jump/poll`（GET，**长轮询**）：Web 客户端半把它挂起
    直到有跳转（或 25s 超时）——后台标签页的定时器节流不会掐断基于
    setInterval 的轮询；有未消费跳转则立即返回，否则 `releaseJumpWaiters` 在
    下一个入队时唤醒。
  - `/_dsh/session-monitor/widget`（GET → 独立挂件页 HTML）：**自包含页面**
    `src/widget-page.html`，经 build.mjs 的 esbuild `text` loader 内联进 Host
    bundle，无框架无外部资源，配色复刻浏览器挂件。**双 Tab 主界面**：
    **「待处理」通知列表（主视图）**——2s 轮询
    `/_dsh/session-monitor/notifications`，按**级别开关**（P0 需要处理：
    审批/回答/计划/出错/阻塞/Token 上限/后台任务失败；P1 值得看：完成一轮/子代理/中止/中断；
    P2 信息流默认关）过滤；未读行带 kind 配色 accent 条 + 图标 + P0/P1 标签 +
    轮次 + 会话标题 + 相对时间，头部与 Tab 的红点**只计主会话回合结束**（`done` +
    出错/阻塞/Token 上限/中止/中断；计数取整个 store，**不受级别开关/搜索过滤影响**；
    子代理完成/审批/提问等仍列在待处理列表但不进红点，
    分组头的红色计数同口径）；行点击/「处理」走
    **服务端 jump 队列**跳转并按 `ackOnJump` 自动已读——**按会话整组扣减**（该会话
    其余未读记录一并已读；分组头的红色计数也可直接点击整组已读；**「会话」Tab
    点击会话行同样已读该会话**，红点同步扣减），「忽略」单条
    已读，底部「全部已读」（`POST /notifications/ack`），已读/已解决（「已处理」标签）
    折叠
    进「已读 (N)」区；空态「✓ 没有需要处理的事项」；`autoAckOnOpen` 启动时自动
    全部已读。「会话」Tab = 原列表迁入（运行中/空闲/子代理运行中/待审批状态
    点、子×N 徽标、相对时间、**忙碌豁免的时间窗口过滤**（运行中/有子代理/待审批
    始终显示，与网页挂件同语义；隐藏数只统计窗口隐藏，busy-only 模式下为 0）、
    子代理默认过滤、**已归档会话隐藏**（行级 `archived` 标记；归档行也不再触发
    完成 toast）、只显示运行中），
    footer 显示「N 运行中 · M 显示」；**运行中/子代理执行中的行带任务进度条**
    （细动画不确定进度条 + 「第 N 轮 · 正在执行 <工具>」/「N 个子代理执行中」，
    工具与轮次来自快照同车的 `tools` / `rounds`；目标模式的行升级为**确定进度条**
    「目标 第 X/Y 轮」——数据来自行级 `goal` 字段，暂停/受阻用琥珀/红并常显）；
    **0.2.1 行内补充**：`cwd` 显示为 `📁 <basename>` chip（tooltip 全路径），
    且固定在**会话标题行最右端**（标题撑满整行、过长先省略，chip 不随标题长短移动；
    桌面挂件页与 Web 浮窗同一位置；Web 浮窗的活动时间随之下移到状态行、与徽标条的
    兄弟节点并排，避免和标题抢宽度）；
    `jobs { running, failed }` 显示为「后×N」/「失败 M」chip，只有后台任务时进度条
    走青色「N 个后台任务执行中」；`jobs.running` 的行同 `subagents` 一样被视为 busy
    （突破时间窗口/只显示运行中过滤）；
    `running` true→false 边沿检测「完成一轮」toast 不变（按状态配色、共享
    `notify`/`sound`/`notifyMode`/`autoDismissSec`）；
    头部可拖拽（Tauri `startDragging`）、📌 置顶开关（`setAlwaysOnTop`）、✕ 隐藏
    （`hide()`，托盘「显示挂件」唤回）、⚙ 设置弹窗——**共享字段直读直写 Host
    设置存储（`/_dsh/session-monitor/settings`，与网页版实时同步）**：完成提醒/
    通知方式/自动消失秒/提示音/只显示运行中/子代理/时间范围/**桌面端会话监控**（主开关，默认关——打开时经 `dsh-smon://` 协议拉起桌面应用：未运行则启动并直接显示窗口、已运行则唤出前台；关闭后本挂件停止一切数据轮询与提醒、盖「已暂停」遮罩，头部与设置仍可用，遮罩上「开启监控」一键恢复，网页侧关闭同样 5s 内生效；网页挂件不受影响）/**处理后自动已读/
    打开时自动全部已读**；「刷新间隔」与三个**级别开关**是桌面独有
    （`dsh.smon.desktop.settings` 缓存）；`__TAURI__` 缺席时退化为普通浏览器页
    （`window.open` 跳转）。
  - `/_dsh/session-monitor/notifications`（GET → `{ ok, value: { seq, unread,
    notes } }`）：**通知 inbox 全量快照**——记录 `{ id, sessionId, kind, title,
    round?, at, ackedAt?, resolved? }`（v1 全量 + 客户端签名 diff，不做增量）；
    `unread` 为全部未读记录数；**红点数字由客户端从 `notes` 里数未读的主会话回合结束
    记录**（`done` 加 `error`/`blocked`/`max-tokens`/`aborted`/`interrupted`；这些只在
    非子代理会话产生，子代理完成是 `subagent` 记录），其他 kind 不进红点；
    **已归档会话的记录在此读取时被隐去**（`NotificationStore.snapshotExcluding`，
    `unread` 只算保留记录）——归档是「收起来」，既不该继续点红点，也不该把用户送到
    Harness 拒绝打开的已归档会话；是隐藏不是 resolve，取消归档后按原未读状态恢复。
  - `/_dsh/session-monitor/notifications/ack`（POST `{ ids }` / `{ sessionId }` /
    `{ all: true }` → `{ ok, count }`）：**已读确认**，持久化到同一条目的 `inbox` volatile 字段。
  - `/_dsh/session-monitor/events`（POST `{ sessionId, kind: 'question' |
    'plan-review' | 'new-session', state: 'open' | 'closed', title? }`）：
    **网页端 relay（幂等备份）**——question/plan-review 已由 host 经工具调用检测
    （见上），此端点供网页半在 `pendingInteraction` 出现/消失边沿冗余上报；
    host 幂等落库（open 时已有未决记录则 no-op，closed 时 resolve）。
- Client 半（`src/client/index.ts`）：`inject = ['slots', 'sessions', 'uiWorkspace', 'locale']`，注册
  `shell.overlay`，id `session-monitor`，order **90** → `SessionMonitorWidget`；再注册
  `widgets.config`，id `session-monitor`，order 0 → `SessionSettings`（配置弹窗，
  管理器缺席时自动跳过）；再注册 `plugins.row.config`，key
  **`@dsh-plugins/dsh-widgets-plugin#ui-session-monitor`** → `SessionMonitorRowConfig`
  （官方 Plugins 页上该行的配置页，同一个面板；理由同 balance 一节）。**桌面桥（服务端中转）**：① 设置镜像——本地 save
  （`dsh.smon.settings-changed` 事件）debounce 300ms POST
  `/_dsh/session-monitor/settings`，启动 + 5s 轮询 GET，与 localStorage 有差异才
  写入 + 重发事件（网页挂件/配置面板仍只读 localStorage，零改动）；
  ② jump 消费——1s 轮询 `/_dsh/session-monitor/jump`，见未消费的
  `{sessionId, at, consumed:false}`（at 大于上次处理）就 `ctx.uiWorkspace.openSession`
  （Workspace UI 服务，需要 `uiWorkspace` 在 inject 列表里）+
  `window.focus()` + POST `{consume:true}`，未知会话抛错则不消费（桌面回退）；
  ③ 启动 URL `?dsh-open=<id>` 深链按 0.8s×N 重试选中该会话；
  ④ **interaction relay（幂等备份）**——`SessionMonitorWidget` 在 `pendingInteraction`
  （question / plan-review）出现/消失边沿 dispatch `dsh.smon.relay` window 事件，
  本半转发 `POST /_dsh/session-monitor/events`（open/closed）；host 已能经
  `ask_user_question` / `exit_plan_mode` 工具调用自行检测这两类 P0（纯桌面可见），
  relay 只是冗余兜底（`pushInteraction` 幂等，不重复入账；`approval` 由 host 审批
  日志直接覆盖，不 relay）。
- 数据来源：标准 `useSessions` 全局 prop（`SessionListState` 的 `ids` / `byId`）；
  **当前选中会话由列表行的 `mainView` 引用计数派生**（`SessionListState.current` 已删除，
  见 `src/client/session-selection.ts` 的 `currentSessionId()`）——**无 Host RPC、无轮询**，
  运行时经 `host/session-status` 帧实时推送 `running` 状态；等待用户状态统一读
  `useSessionStatus`（`Map<SessionId, { running, pendingInteraction, completionUnread }>`，
  kind 取 `status.pendingInteraction?.kind`）。**`running` 一律按「状态表优先、列表行兜底」
  读**（`statuses.get(id)?.running ?? row.running`，与 harness 自己的 session tree 同规则）：
  状态表由 Host 的 `api-session/status` 边沿驱动，异常/中止结束的回合会立刻清掉，
  而列表行还可能停在旧快照上——只看列表行就会让忙碌 / 「子×N」/「后×N」/进度条
  挂着不消（浮窗 `runningById` 与紧凑卡片同规则，见 `SessionMonitorWidget.tsx`、
  `cards.tsx`）。
- **每会话后台任务**：不再依赖 runtime 的全局镜像（`SessionListState.jobsBySession`
  已删除），改由 `ctx.jobs`（`@deepseek-ai/dsh-api-job-controller/client`）提供——
  `ctx.jobs.state` 是只含「有观察者」会话的 roster 可观察源，`ctx.jobs.watchRows(id)`
  按会话引用计数开一条 `job.list` 流（返回释放函数）；本包在
  `src/client/jobs-bridge.ts` 封装成 `useWatchedJobRows(select)` + 纯策略
  `jobWatchTargets()`（可单测），浮窗与紧凑卡片共用同一个 bridge。
  **观察范围收敛**：0.1.5 的全局镜像是 O(1)，而 0.1.7 每个会话一条流，所以只观察
  running、roster 里已持有在跑/停止中任务、以及当前会话——空闲且从未报过任务的会话
  不观察（它也不可能产生任务）；会话停下后只要还有在跑任务（跨轮次的后台任务）就继续
  观察，任务全部落定后才释放。服务用 `ctx.inject(['jobs'], …)` 迟到安装（`dsh.client.inject`
  只排预取、不保证 apply 顺序），bridge 在被替换时重建订阅与全部 watch。
- 会话列表：过滤 blank（从未开跑的 New Session）行、**已归档会话**（Workspace
  Controller 的注册表级归档集合，经 `src/client/archive-bridge.ts` 桥接
  `ctx.workspaces.list`；归档行连同行/忙碌计数/子代理聚合/job 观察/完成或等待提醒
  一并剔除，归档时还会清掉该会话的队列提醒、toast、系统通知与「本轮完成」标记——
  归档是用户把会话收起来，Host 只会归档已停掉工作的会话）与**子代理会话（默认过滤，
  `showSubagents` 开关可重新显示）**；运行中置顶（呼吸绿点）+ 本轮完成（黄点，
  访问后清除）+ 空闲（灰点）排序；每行显示 `displayTitle`、子代理（仅开启时）/
  当前徽标、等待输入状态（**`plan-review` 单独显示紫色「等待计划评审」**，与
  question/approval 的通用「等待输入」区分）、相对更新时间；主代理行带**「子×N」徽标**（聚合
  `origin==='subagent' && running && parentId` 的实时计数，N=0 不显示）。
- **时间窗口过滤**：`timeWindowMin`（默认 60，0=全部）只保留窗口内活跃过的会话；
  **运行中会话始终显示**（`updatedAt` 只反映创建/最近 prompt，不能据此隐藏正在
  工作的长任务）；"最近活跃"取 `max(updatedAt, lastActive)`——挂件在观察到会话
  开始/结束一轮时把时间戳写入 `dsh.smon.lastActive`（localStorage，25h TTL 裁剪），
  刷新后仍生效；被窗口隐藏的会话数在列表底部淡色提示（`hiddenRecent`）。过滤与
  相对时间由 30s 的 `now` tick 驱动重算（`useSessions` 快照只在列表变更时更新，
  没有 tick 则超时会话不会随时间被隐藏）。
- **完成一轮提醒**：`useEffect` 内 diff `running` true→false 边沿（一次边沿 = 一轮
  完成，goal 多轮同样适用）把完成会话放入 pending 队列；**3s 轮询** `/_dsh/
  session-monitor/status`（**无条件轮询**——同一响应同时喂养 turn/end reason 与
  进度显示的 `tools`/`rounds`，关掉两类通知后进度标签仍刷新）拿到 Host 的
  `turn/end` reason 后由 `flushPending`
  生成 toast（右上堆叠，新的在最上），带「跳转」（`ctx.uiWorkspace.openSession(id)`，
  inject 面注入，需要 `uiWorkspace` 服务）与「知道了」按钮；Host 缺席（路由 404）或 reason 超时（12s）退回基础
  kind。**toast 按状态配色**（CSS 变量 `--toast-accent` 驱动左侧色条与标题色）：
  `done`（琥珀 ✓ 正常完成）/ `interaction`（蓝 ✋ 等待输入）/ `subagent`（紫 ⇄）/
  `error`（红 ✕）/ `aborted`（灰 ■）/ `blocked`（橙 ⚠）/ `max-tokens`（橙 ⇥）/
  `interrupted`（灰 ⏸）；
  `notifyMode: 'auto'`（N 秒自动消失，默认 8s，上限 5 条丢最旧）或 `'confirm'`
  （需确认才关：同会话新一轮替换旧提醒、未确认不被新提醒挤掉，上限 12 条，超高
  滚动）；可选 WebAudio 双音提示音。**浏览器通知**（`browserNotify`，默认关）：
  `Notification` API 权限 granted 时对每轮完成发系统通知（标题按 kind 区分，
  `tag` = `dsh-smon:<id>` 同会话替换不堆叠，`onclick` 跳转会话 + focus 窗口）；
  权限在配置弹窗勾选时经 `requestPermission()` 请求，denied 时提示去站点设置。
  浏览器通知与挂件 toast 互相独立，且都受子代理/当前会话过滤。
- **点击跳转**：行点击 / toast「跳转」→ `ctx.uiWorkspace.openSession(id)`（Workspace UI 服务，需注入 `uiWorkspace`），应用立即切会话。
- **任务进度显示**：有任务在执行的会话（`running` / 有运行中子代理 / 有运行中后台
  任务）在行标题下方显示**细动画不确定进度条**（无百分比信号，扫光动效表示执行中）
  + 一行小字标签：运行中 → 「第 N 轮 · 正在执行 <工具>」（工具名 = Host `tools`
  表随 3s 轮询刷新，取该会话最新打开的 `tool/call`，`tool/result` 或回合结束即
  清除；轮次 = Host `rounds` 累计数 + 1，不 TTL 裁剪故长回合准确，Host 缺席退回
  挂件自身观测轮次 + 1）；忙碌非运行中 → 「N 个子代理执行中」/「N 个后台任务执行
  中」（单个后台任务时显示任务标签如「后台任务 · npm install」）。
  **同一会话多种活动并存时颜色轮换**：当一行同时有 2~3 种活动在跑（运行中的回合 /
  子代理 / 后台任务的任意组合），进度条的强调色与标签按**共享相位每 1.6s 轮换**一圈
  （绿 = 回合、紫 = 子代理、青 = 后台任务），避免优先级低的活动被永久盖住——「既有
  后台任务又有子代理」时紫/青交替即可一眼看出两者都在跑。相位模数取 6（2、3 都能
  均分），整个列表共用一条 `setInterval`（`PROGRESS_ROTATE_MS` /
  `PROGRESS_ROTATE_STEPS`），且仅有这种行可见时才起；单一活动保持原来的固定
  颜色/文案，**goal 确定进度条不参与轮换**。
- **任务目标（goal）进度**：会话处于**目标模式**时进度条升级为**确定进度**——
  读 `row.projectionValues.goal`（`goal` 会话投影，随 `useSessions` 响应式推送，
  **无 Host RPC**；真实类型由 `@deepseek-ai/dsh-goal` 声明，本包以 loose 形状
  读取），`roundsStarted / maxGoalRounds` 按真实百分比填充（`.progressFill`，
  蓝），标签「目标 第 X/Y 轮」（运行中附工具名「目标 第 X/Y 轮 · 正在执行
  <工具>」）；**已暂停 / 受阻** 的目标改琥珀 / 红色进度条并显示
  「目标已暂停 / 目标受阻 · 第 X/Y 轮」，且**即使会话不在回合中也显示**（值得
  一眼看到，不参与忙碌排序）。
- **红色 inbox 徽标（只计主会话回合结束）**：5s 轮询 `/_dsh/session-monitor/notifications`，
  头部与收起胶囊显示客户端数出的未读**回合结束**记录数（`RED_DOT_KINDS`：`done` 加
  `error`/`blocked`/`max-tokens`/`aborted`/`interrupted`），
  0 隐藏；审批/提问/子代理完成/标题变更等**不计数**（仍进桌面待处理列表）。
  **点击 = 处理**——跳到最新一条未读回合结束记录所属会话并
  `POST /notifications/ack { sessionId }` 标记该会话全部未读已读（`done`/`title`/
  `new-session` 记录不会自动消解，这是网页侧红点消下去的唯一入口；收起胶囊的
  徽标同样可点）。展开面板头部的 **✓ 按钮**在任何未读记录存在时可见（不只完成），
  可**全部已读、不跳转**（`POST /notifications/ack { all: true }`）。记录已读状态经 Host
  共享，桌面端已读后网页徽标同步消失。Host 缺席（路由 404）时优雅保持 0。
- 配置（`SessionSettings`，读写 `localStorage` `dsh.smon.settings`，改后经 window
  CustomEvent 通知挂件即时生效）：提醒开关、关闭方式、自动消失秒数、提示音、
  **浏览器通知（含权限状态：已授权 / 被拒 / 待授权）**、提醒当前会话开关、
  显示子代理开关（默认关）、只显示运行中、**时间范围**（全部 / 15m / 30m / 1h /
  3h / 6h / 24h，默认 1h）、显示完成标记、**桌面 inbox 的「处理后自动已读」与
  「打开时自动全部已读」**；另有「重置位置、缩放与宽度」/「重置设置」。**每一行都先过环境判定（组件 31）**：
  桌面三项（「桌面端会话监控」+ 上述两个 inbox 开关）只在 **web** 渲染——Tauri 挂件只连
  网页版部署（127.0.0.1:3080）；**官方 Electron 桌面端**（`official-desktop`）里整段
  「桌面」区只剩一句说明文案（该壳没有第二个进程可拉起，而这三项配置的桌面挂件只连网页版
  部署、此壳够不到；文案里指路挂件页 ⚙ / 网页端面板，后台提醒交给上面的「浏览器通知」）；
  Tauri 壳内（`tauri`）该区整段不渲染。`Notification` /
  WebAudio 缺席时，「浏览器通知」「提示音」两行也整行省略。**配置依赖提示**：
  「只显示运行中」开启时时间范围不生效（运行中豁免窗口、空闲被开关藏掉）——配置
  面板此时对时间范围做视觉淡化并提示"关掉后立即生效"，值仍可预配置；列表的
  「已隐藏 N 个更早的会话」提示只统计时间窗口隐藏数，运行中模式下不显示。
- 面板位置持久化（`dsh.smon.pos`），默认右下角（right 16 / bottom 150），拖拽夹紧
  视口；缩放持久化（`dsh.smon.scale`，0.6×–1.6×，拖右下角手柄）；**宽度持久化
  （`dsh.smon.width`，220–720px，拖左下角手柄，右边缘固定、向左拖变宽）**——
  位置/缩放/宽度都由「重置位置、缩放与宽度」一并清除；头部「—」收起为
  胶囊（显示运行中数量），点胶囊展开（tap 检测，拖动不误触）。
- **视觉**：面板 / 收起胶囊 / 完成提醒条用**液态玻璃**材质——与彩虹流光输入框
  同一配方（165° 半透明白渐变 + `blur(5px) saturate(1.35)` 磨砂 + 1px 边缘反光 +
  柔和投影，`--smon-glass-*` token 主题感知，`prefers-color-scheme: light`
  换浅色玻璃）。
- 字典 NS `session-monitor`（zh / en），经 `LocaleNamespaceMap` 类型合并声明。
- 类型面：`SessionMonitorWidgetProps`、`SessionMonitorInject`、`SessionSettingsInjected`、
  `SessionMonitorKey`、`MonitorSettings` + `DEFAULT_SETTINGS` / `loadSettings` /
  `saveSettings`（`./client` 类型面）。
- 依赖：`@dsh-plugins/client-ui-widget-manager`（type-only，peer）；`zod`（deps，投影
  状态/线协议 schema）、`@deepseek-ai/cosmokit`（deps：手写 `Config` 接口的具名引用）；
  `@deepseek-ai/cordis`、`@deepseek-ai/cordis-plugin-loader`（`loader/volatile-update`
  事件 + `Fiber.entry`）、
  `dsh-api-session-controller`、`dsh-api-job-controller`（`ctx.jobs` /
  `watchRows`，inject + peer）、`dsh-client-ui-renderer`、`dsh-client-ui-session`、
  `dsh-client-ui-workspace`（`ctx.uiWorkspace.openSession`，inject + peer）、
  `dsh-client-ui-plugin-manager`（type-only：官方 Plugins 页的 `plugins.row.config`
  槽契约；运行时不 require）、
  `dsh-client-ui-layout`、`dsh-client-ui-slots`、`dsh-client-locale`、
  `dsh-settings`（`ctx.settings` 的 `SettingsForms` 类型合并，peer）、
  `dsh-session-projection`（Host 半投影注册表 + 类型面，peer——**可选组合**：
  缺席时 `installTurnEndProjection` 不注册，仅保留路由路径）、
  `dsh-session`（Host 半 `session/event` 类型，peer）、`react`（peer）。
- 构建：Host → `lib/index.js`（ESM，外部化）；Client → `lib/client.js`
  （ModuleLoader CJS + 内联 CSS，Vite library mode）。

### 3.7 彩虹流光（`client-ui-rainbow-flow`）

- 包：`@dsh-plugins/client-ui-rainbow-flow`（`packages/dsh-client-ui-rainbow-flow`），**纯 UI**。
- Host 半（`src/index.ts`）：空 apply（surface 占位）。
- Client 半（`src/client/index.ts`）：`inject = ['slots', 'locale']`，在
  `conversation.input.left`（ui-conversation 声明的输入框工具行席位，
  `InputZone` owner 契约）注册两个条目：
  - id `rainbow-flow-glow`，order **99** → `RainbowFlowGlow`：会话运行中时，
    输入框卡片四周渲染**通透玻璃 + 呼吸彩虹光晕（无边框）**——
    **整个输入卡变通透玻璃面板**（`:global([data-composer-card][data-rf-send])`
    把产品实心深色背景替换为**两段白色玻璃渐变** `linear-gradient(165deg,
    var(--rf-glass-panel-hi)→lo→mid)`（淡淡的光穿过玻璃，无人为顶部高光弧）+ 
    `isolation: isolate`——深色主题下淡白
    玻璃让卡片比背景稍亮呈磨砂发白透光，而深灰半透明会与背景融为一体看不出
    透明；**玻璃材质主题感知**：`--rf-glass-*` token 在 `@media (prefers-color-
    scheme: light)` 下切换为高对比浅色玻璃（面板提亮、阴影变深蓝调），按钮图标
    同步翻转为深色保证可读；并由卡片 **`::before` 轻磨砂层**（`backdrop-filter:
    blur(5px) saturate(1.35)`，`position:absolute; inset:0; z-index:-1`）轻柔
    模糊背后内容——**轻模糊让背后内容清晰、强增饱和让背后色彩透出发光**
    （重 blur 26px 会变成蒙雾墙）；磨砂层放伪元素而非卡片本身，是因为卡片级 backdrop-filter
    会成为内部 fixed Tooltip 的 containing block 把气泡打出屏幕，伪元素与内容是
    兄弟关系不受影响；卡片 `box-shadow` = **上下边缘细反光线**（`inset 0 1px 0
    rgba(255,255,255,.40)` 顶部亮 + `inset 0 -1px 0 rgba(255,255,255,.26)`
    底部柔）+ 外投影——克制精致、无大片高光弧；关闭开关即移除
    `data-rf-send` 恢复原厂；不支持
    `backdrop-filter` 时仍保留半透明白玻璃）+ **呼吸彩虹光晕**（`.glow` 改为
    **两层 screen 混合 box-shadow 光晕**：暖彩虹层 `.glow` + 冷蓝紫层
    `.glowCool`，都是**16 方向 box-shadow**（每方向一个纯彩虹色相、间隔 22.5°：
    红→橙→黄→绿→青→蓝→紫→粉，两两之间有中间色；小偏移 7px + 宽 blur 34px
    让色相与左右相邻色都重叠成平滑连续彩虹渐变、无分段）+ **`mix-blend-mode:
    screen` 加色混合**——box-shadow
    天然在**元素外侧**（卡片内部完全干净、输入框从不被染色）且**跟随
    `border-radius`**（光晕沿卡片圆角弯折；mask 挖环做不到——线性渐变 mask
    直边会切直角，故弃用）；**发光层精确对齐卡片边缘**（`.glow` `inset: 5px`
    = flow 外扩量，`border-radius: 22px` = 卡片圆角 27−5，阴影峰值正好落在
    卡片边缘上）；**所有阴影 spread 0**（正 spread 会在边缘切出
    全强度核心 = 可见的「内部轮廓」亮线；spread 0 让 blur 承担全部衰减、峰值
    在边缘向内外双向渐变）+ **柔和 inset 内发光**（读起来像卡片本身发光）；
    screen 混合让颜色在深色页面上保持亮丽鲜明
    （普通混合会塌成暗影）；亮色主题回退 normal 混合 + 低 alpha：rAF 循环
    积分**呼吸相位**（phase += hz·2π·dt），每帧只写两层的 **opacity
    （0.18↔0.38 正弦脉动，纯明暗呼吸、无 scale——避免缩放露出内部轮廓）** 一个
    **合成器友好**属性——静态 box-shadow 层只栅格化一次，**零重栅格化**；
    **呼吸频率由 token 速率驱动**（见下）；**另加 CSS `hue-rotate` 色相缓慢
    流动**（48s/圈：8 方向位置不变、每个色相漂移成下一个——红→橙→黄→…→粉→红，
    几何不动；`prefers-reduced-motion` 冻结）；**心情感知色调 = 双层交叉淡化**
    （模型思考/工具调用无输出时 mood 因子缓动到 1，opacity 从暖层移到冷层、
    输出时回到 0——纯 opacity 动画，无任何重栅格化）；
    **reduced-motion 渲染单帧静态中间呼吸位**（matchMedia change 监听恢复/
    停止）+ **IntersectionObserver 视口外停 rAF**；**不支持 `mix-blend-mode:
    screen` 的浏览器回退普通混合**（变暗但完整，同样不染色输入）；
    层是卡片内的绝对定位元素（`inset: -5px`，containing block = 卡片的
    `position:relative`），自动跟随卡片高度，无需测量；
  - id `rainbow-flow-toggle`，order **100** → `RainbowFlowToggle`：工具行左端
    **液态玻璃质感**彩虹小圆点开关（半透明渐变 + blur + 顶部高光；关闭时圆点
    变灰），右上角状态点随 `useSession((s) => s.running)` 变绿；开关状态经模块级
    store + `useSyncExternalStore` 与光环共享，持久化到 `localStorage`
    （`dsh.rnglow.enabled`，默认开）。
  - 另注册 `widgets.config`，id **`rainbow-flow`**，order **0** →
    `RainbowFlowSettings`（`src/client/SettingsPanel.tsx`）：「小组件」tab 行上的「配置」
    弹窗——**透明度**（40/70/100%）、**速度灵敏度**（0.5×/1×/1.5×）、**思考
    冷色调开关**、**命令按类别上色开关**（`commandColor`，默认开）、**最新行动彩虹扫字开关**（`commandSweep`，默认开），外加**命令文字颜色**（**每类命令** shell/read/search/write/
    edit/code/web/ask/plan/task/memory/think/other 一个取色器 + 单行恢复默认；标签
    复用 `classify.ts` 的 `CATEGORY_LABELS` 双语，按文档语言取；取色即写入
    `toolColors`）（旧的「云缕数量」旋钮随粒子流效果一起移除：光晕是连续的一整
    圈，没有缕数可调）；读写 `src/client/settings.ts`
    （`RainbowFlowSettings` + `DEFAULT_SETTINGS` / `DEFAULT_TOOL_COLORS` +
    `loadSettings`/`saveSettings`/`subscribeSettings`/`getSettings`，uSES store，
    `toolColors` 为 `Record<ToolCategory,string>`，持久化 `dsh.rnglow.settings`，
    含旧 `wisps` 键的持久化数据被忽略），已挂载的光环实时生效（透明度缩放呼吸
    幅度、速度缩放 `rateToDuration` 映射、冷色调开关控制暖层→冷层交叉淡化）；
    命令颜色经 `mountToolAccent()` 写成 `<html>` 内联 `--rf-tool-*` 覆盖样式表
    `:root` 默认，已上色的命令卡实时变色。
  - **0.2.1**：同一面板另注册 `plugins.row.config`（key
    `@dsh-plugins/dsh-widgets-plugin#ui-rainbow-flow`）→ 官方 Plugins 页 bundle 行的
    配置页（`view: 'summary' | 'page'`；summary 用 `rowConfigSummary`）。
  - 另在 `conversation.input.right`（order **150**）注册 id `rainbow-flow-send`
    → `RainbowFlowSend`：**发送/停止按钮液态玻璃美化 + 动态效果**——主操作按钮
    （空闲=发送箭头、运行中=停止方块）是产品自带 chrome 不是插槽，故探针
    组件（`display:none` 零尺寸 span，经 `closest('[data-composer-card]')`
    定位输入卡）把按钮有效状态镜像到卡片 `data-rf-send`（`off`/`send`/`stop`，
    与 InputBar `primaryStops = running && subagent===null` 同语义；开关关闭
    时移除属性 = 原厂外观），纯全局样式表 `src/client/SendButton.css`
    （非 CSS module，免哈希）按 `[data-composer-card][data-rf-send=…]
    button[class*="_primary"]:last-of-type:not(:disabled)` 选中按钮：
    **液态玻璃面板**——两层背景（白色高光渐变 `linear-gradient(150deg,
    rgba(255,255,255,.22)→.05→.12)` 叠加 conic 彩虹 `--rf-palette` 透出）+
    `backdrop-filter: blur(8px) saturate(1.3)` + 内高光/细玻璃描边/柔和投影
    （box-shadow 叠加，不动原 `border:none` 以免撑大 34px）；`send`（空闲有
    草稿）**呼吸光晕**（box-shadow 3s 缓动，含内高光保持）；`stop`（运行中）
    **彩虹旋转**（`@property --rf-btn-angle` 注册角度插值，3s linear；不支持
    `@property` 时阶梯旋转回退）+ **扩散雷达脉冲环**（`::before` 白色细环
    scale 1→1.5 淡出，1.6s）；hover 提亮滤镜；禁用态（空草稿）`:not(:disabled)`
    跳过；`prefers-reduced-motion` 冻结全部动画。选择器锚定稳定的
    `[data-composer-card]` 属性 + CSS-module `_primary` 后缀（哈希前缀随
    harness 构建变化、本地名不变），harness 升级后仍生效。
  - **会话命令卡按类型上色**（`src/client/toolAccent.ts` + `classify.ts` +
    `ToolAccent.css`，**非插槽、纯 DOM 装饰，始终开启**）：会话记录里模型每个
    工具调用卡片读取其稳定的 `data-tool="<工具名>"` 属性（harness ToolRow
    自带；**shell 卡例外**——它由专用卡片组件（`tool.call.toolview` 的 `bash`
    键）渲染，只带 `data-variant="bash"`、没有 `data-tool`，故按变体直接归入
    `shell` 类别）→ `classifyTool()` 按工具名启发式分类（shell/read/search/write/edit/
    code/web/ask/plan/task/memory/other，首条正则命中即定，含 bash/pwsh/read_file/
    apply_patch/web_search/ask_user_question 等常见工具名；**读取/编辑**家族用
    `(_|$)` 连接感知边界（`read_image`/`str_replace_editor` 因此落对类别），**任务类**
    （`todo_write`/目标/`schedule_*`/`team_task_*`/`job_*`/`workflow`/`ralph`）归入
    独立的 **task（任务）** 类别；其余 `\b` 锚点有意保留精确名匹配，避免把
    `run_code`（会被 shell 规则抢走）/`wait_agent`/`list_subagent_models`/
    `load_workspace_dependencies` 等误映射）→ 一个
    `MutationObserver`（`childList` + `attributes[data-tool,data-variant,hidden]`，仅写
    `data-rf-tool-cat`/`title` 这两个不被观察的属性，无自触发）把类别写回卡片
    （**可见性前提**：行是否上屏由工作详情模式决定——`compact`/`standard` 的
    `stepGrouping: 'collapsed'` 收起每一轮的过程分组，`[data-step-process-body]` 带
    `hidden="until-found"`，需展开才可见；`detailed`（0.2.0 默认）为 `'history'`，只在轮次
    结束后折叠；`verbose` 为 `'none'` 从不折叠。插件不给隐藏行上色、不与折叠策略对抗），
    再由 `ToolAccent.css` 给卡片上色：左侧亮一条**对应颜色的边条**，**相关
    文字也按类别上色**——**标题用主题感知渐变**（`background-clip: text`，
    `--rf-tool-accent` → 主题感知亮端，`@supports` 同时要求 `background-clip`
    与 `color-mix`，否则标题回退纯类别色）、**前导图标**类别色（`currentColor`）、
    **摘要行**用类别色与 `--dsw-alias-label-tertiary` 的 `color-mix` 柔和色调
    （保持次级可读；`:not([class*='_errorSummary'])` 排除错误红，0.1.7 新增的
    `_stoppedSummary`（中断/警告色）同样排除，`[class*='_summary']` 还会子串命中
    `_summarySuffix`（diff 统计等尾随文字），故一并排除）；
    **读/写/编辑类工具的文件路径**是 `_fileLink` 可点击链接（不是 `_summary`），
    用**纯类别色**渲染并 `text-decoration-color: currentColor` 保下划线（不用渐变，
    以免 `background-clip: text` 吃掉下划线）；文字
    按 CSS-module **本地名后缀** `_title`/`_leading`/`_summary`/`_fileLink` 选中
    （同发送按钮
    `_primary` 技巧），悬停 native `title` 显示类别名——**不重渲染卡片、不改动
    产品 DOM**，harness 升级后仍生效；未知工具归入"命令"默认色。observer 除
    `[data-tool]` 外还识出 **「Think」思考推理行**（`data-variant="think"`，模型
    的 reasoning 块、非工具卡），归类为新增的 **`think`**（淡紫 `--rf-tool-think`
    `#c084fc`）并同款上色；另由 `applyFoldAccents` 给**两条折叠父行**（过程分组座位 / 整轮控制行）
    盖上其**最新子命令**的类别（`data-rf-group-cat` / `data-rf-turn-cat` + 内联 `--rf-tool-accent`，
    每帧重算；`ToolAccent.css` 对这些行只设 `color`、绝不使用 `background-clip`，标题文字因此不会被
    刷成透明；最新行动被折叠隐藏时，扫字改标该父行 `data-rf-latest-fold`（与行标记同规则：正文回复出现即熄灭），扫字规则只作用其
    `_label` 真实文本 span 并排除 TextShimmer 装饰副本）。
    全套 13 色**一色一家族、明显可区分**（暖色系 绿/黄/橙/棕，
     冷色系 蓝→青→靛→紫→淡紫 逐一错开，红色专属 ask，青绿专属 task（任务类），仅 other 为灰）；**每类颜色可按用户配置自定义**（经 `settings.ts` 的 `toolColors` → 本模块写成 `<html>` 内联 `--rf-tool-*`，覆盖样式表 `:root` 默认并实时生效，配置面板「命令文字颜色」编辑）；**最新行动（命令/思考）被彩虹扫过（正文除外）**（会话里**最新的一条**——命令卡或 `data-variant="think"` 思考行，`setLatest` 在 `[data-tool]` 与 `[data-variant="think"]` 的并集取最晚**未被折叠隐藏**的一行标 `data-rf-latest`（0.1.7 过程分组的折叠内容默认带 `hidden="until-found"`，标到隐藏行等于看不见；若最新可见行之后还有被折叠的更新行动则不标）——其 `_title`/`_summary`/`_fileLink` 被 `ToolAccent.css` 的**流动彩虹渐变**（`background-clip: text`）扫过每个字符，输出正文不参与；**跟随最新行动持续**（read/edit 等秒完的命令也亮），直到**其后出现正文回复**（只按 flow-item 结构判定，并**沿嵌套的 `[data-chat-flow]` 层级逐层向上找**——0.1.7 把命令卡嵌进过程分组，正文在整组之后的更外层；隐藏的 flow item 不算正文）才熄灭）——纯 CSS、不重渲染 DOM、`prefers-reduced-motion` 冻结为静态彩虹；**受 `commandSweep` 开关控制**（本模块把设置写成 `<html>` 的 `data-rf-sweep='on'|'off'` 门控；`setLatest` **每次从 DOM 确定性重算** `[data-tool]`/`[data-variant="think"]` 并集里最晚一行来标 `data-rf-latest`，并据 flow-item 结构（跨嵌套 `[data-chat-flow]` 层级）判定其后方是否出现正文回复（无 sticky 状态，无 `textContent` 误判）——扫字选择器只用并集标出的 `data-rf-latest`，故**独立于 `commandColor` 上色开关**）。命令上色本身**受 `commandColor` 开关控制**（关掉时本模块停止打标签并清除已有 `data-rf-tool-cat`/`title`，命令卡恢复原厂外观）。
  - **0.2.1 适配**：聊天流改由槽渲染，行被包进
    `<div data-slot="conversation.chat.flow" style="display:contents">`，因此
    `toolAccent.ts` 的 `FLOW_LEVEL_SELECTOR` 是
    `'[data-chat-flow], [data-slot="conversation.chat.flow"]'`（否则正文回复不再是
    折叠座位的兄弟节点，「最新行动」扫字永不退休）；`isVisible()` 把
    `[data-chat-motion="collapse"]`（`collapseTiming: 'next-input'` 的折叠过渡态）
    也算作隐藏。实测（114 行会话）：`data-rf-tool-cat` 114、`data-rf-group-cat` 6、
    `data-rf-turn-cat` 1，正文回复落地后 `data-rf-latest` / `data-rf-latest-fold`
    均为 0。
- **呼吸节奏随 token 速率**：光环组件内 500ms 采样 `useChat((c) => c.legacy.partial)`
  （流式输出内容）文本长度增量 → 估算每秒输出 token 数（约 2 字符/token，EMA 平滑）
  → 映射呼吸周期 5s（慢）↔ 1s（快）——静止时是舒缓的深呼吸、峰值输出时是
  轻快的急促呼吸；思考/工具调用间隙平滑回落；运动模型抽在纯
  模块 `src/client/rate.ts`（`rateToDuration` / `rateToSpeed` / `easeSpeed`，
  无 DOM 依赖，缓动时间常数 `SPEED_EASE_TAU` 0.8s）。
- **呼吸平滑过渡**：rAF 循环里呼吸频率以指数缓动（`easeSpeed`，
  `1 - exp(-dt/τ)`，帧率无关——`(exp(-dt/τ))^n = exp(-t/τ)`）逼近采样目标
  并连续积分**呼吸相位**（`phase += hz·2π·dt`），呼吸不跳拍；每帧只写两层
  光晕的 **opacity**（合成器友好，静态 box-shadow
  层只栅格化一次，**零重栅格化**；**无 scale**——缩放会让发光层边缘脱离
  未缩放的卡片、峰值时露出内部轮廓）。不再直接改 `animation-duration`（那样会
  重置动画当前时间、呼吸相位跳变）。
- **性能**：循环**按可见性门控**（effect deps `[on, running]`，运动状态存
  refs）——开关关闭或会话空闲时不调度任何 rAF 回调，空闲输入框零成本；
  **`IntersectionObserver` 视口外暂停**（输入框滚出视口停 rAF，省电）；
  **零重栅格化**——呼吸与心情感知都只写 opacity/transform，静态 box-shadow
  层保持已栅格化；开关/回合切换间呼吸相位与频率经 refs 无缝衔接；
  光晕是独立层，逐帧写 opacity/transform 不污染底层输入卡片；彩虹配色收敛到
  `--rf-palette`（光晕/开关圆点/按钮共用）。
- **运动模型冒烟测试**：`docs/speed-smoke-test.cjs` 用 esbuild 打包真实
  源码，断言帧率无关（float-exact）/ 单调收敛无过冲 / 边界钳制（5s..1s）；
  运行 `node packages/dsh-client-ui-rainbow-flow/docs/speed-smoke-test.cjs`。
  （旧的 `docs/particles-smoke-test.cjs` 随粒子流效果一起删除——呼吸光晕是
  静态 box-shadow 层，没有粒子几何/运动模型可测。）
- **降级**：不支持 `mix-blend-mode: screen` 的浏览器回退普通混合（变暗但
  完整，同样不染色输入）；不支持 `backdrop-filter` 的浏览器仍保留半透明
  白玻璃（磨砂模糊是增强）；`prefers-reduced-motion` 下 JS 跳过 rAF 循环、
  渲染单帧静态中间呼吸位（matchMedia `change` 监听实时响应系统设置切换）。
- 依赖：`@deepseek-ai/cordis`、`dsh-client-ui-renderer`、
  `dsh-client-ui-session` / `dsh-client-ui-chat`（`useSession` / `useChat` 会话作用域
  标准 prop，peer）、`dsh-client-ui-conversation`（`conversation.input.left`/`.right`
  类型合并，peer）、`dsh-client-ui-slots`、`react`（peer）。
- 构建：Host → `lib/index.js`（ESM，外部化，空 apply）；Client →
  `lib/client.js`（ModuleLoader CJS + 内联 CSS，Vite library mode）。

### 3.8 会话监控桌面悬浮窗壳（`desktop/dsh-session-desktop`，可选）

> **与官方桌面端的分工**：本节描述的 Tauri 壳是官方 Electron 桌面端（见 AGENTS.md
> 「DSH 桌面端（Electron）」）出现之前自建的独立置顶悬浮窗。官方桌面端里看板就在主窗口内，
> 不需要也不应安装本壳；本节描述的 `dsh-smon://` 启动、`/jump` 队列、挂件页与
> `tauri://localhost` CORS 放行**只服务于该壳**，官方桌面端下配置面板整段「桌面」区
> 只剩说明文案（组件 31）——本壳连的是网页版部署（127.0.0.1:3080），与官方桌面端没有直接
> 关系。九条路由按消费方分三类：**两边共用** `/status`、`/settings`、
> `/notifications` 与 `/notifications/ack`（客户端半与挂件页都读/写）；**仅挂件页（Tauri）**
> `/sessions`、`/widget`、`/jump/poll`；**仅其它进程经服务端中转** `/jump`（挂件页投递、网页
> 标签页取走）与 `/events`（客户端半 relay，Host 侧 inbox 已能自主覆盖 question/plan-review）。

- **不是 npm 发布包**：独立 Tauri 2（Rust）应用，位于 `desktop/dsh-session-desktop/`，
  不在 pnpm workspace 内（workspace 只含 `packages/*`、`bundles/*`）；仅用 npm 装
  `@tauri-apps/cli`（本地 `package-lock.json`），产物是 Windows 可执行文件
  （`src-tauri/target/release/dsh-session-monitor-desktop.exe`）。
- **职责边界**：壳只拥有窗口 chrome，不持有任何会话数据/UI 逻辑——
  - 无边框（`decorations: false`）、透明（`transparent: true`）、置顶
    （`alwaysOnTop: true`）、无任务栏（`skipTaskbar: true`）的 320×560 小窗；
  - 启动先加载本地 `src-tauri/assets/start.html`（`frontendDist`，`tauri://localhost`）：
    每 2s 跨源探测 `http://127.0.0.1:3080/_dsh/session-monitor/sessions`
    （路由带 CORS 才可探测），就绪后跳转挂件页 `/_dsh/session-monitor/widget`；
    连不上 8 次后显示「无法连接 Harness」+ 重试按钮；
  - `withGlobalTauri: true` + `capabilities/default.json`（`windows: ["main"]` +
    `remote.urls: ["http://127.0.0.1:*"]`，权限 `core:window:allow-start-dragging` /
    `allow-set-always-on-top` / `allow-is-always-on-top` / `allow-hide` /
    `allow-show` / `allow-set-focus` / `allow-close` / `allow-minimize` +
    **无前缀 `allow-open-in-browser`** + `core:default`）——挂件页经全局
    `__TAURI__` API 驱动拖拽/置顶/隐藏/打开浏览器；
  - **点击跳转（服务端 jump 队列 + 回退）**：桌面与网页跨上下文不共享
    localStorage/BroadcastChannel（WebView2 vs 浏览器各是独立存储分区），所以
    挂件页行点击先 POST `/_dsh/session-monitor/jump` `{sessionId}`（Host 单槽、
    30s TTL）——已开着的 Harness 标签页由插件客户端半 1s 轮询取到后
    `ctx.uiWorkspace.openSession` 原位切会话 + `window.focus()` + POST `{consume:true}`
    （**不新开窗口**）；桌面端 400ms×8 轮询 GET 直到 `consumed`，否则回退到
    自定义命令 `open_in_browser`（`opener` crate）打开系统默认浏览器，URL 带
    `?dsh-open=<id>` 开机深链。**ACL 要点（踩过）**：Tauri 2
    自定义 app 命令在本地 origin（`tauri://localhost`）默认放行，但从远程 origin
    （`http://127.0.0.1:3080`）调用必须过 ACL——`build.rs`
    用 `tauri_build::AppManifest::new().commands(&["open_in_browser"])` 自动生成
    `allow-open-in-browser` 权限（产物写 `src-tauri/permissions/autogenerated/`，
    已 gitignore），capability 里以**无前缀**标识符引用（app ACL 权限不带 `key:`
    前缀）；应用级没有 `Builder::on_navigation`（那是 `plugin::Builder` 的 API），
    故用命令而非导航拦截；
  - **托盘**（`tray-icon` feature）：左键单击或菜单「显示挂件」唤回隐藏的窗口，
    「退出」结束进程；✕ 只隐藏不退出。菜单第一行是**主会话回合结束计数**（灰色
    状态行）：挂件页每次红点数变化经自定义命令 `set_tray_unread` 上报，
    Rust 侧同步更新**托盘 tooltip**（「会话监控 · N 个主会话回合结束」）与该菜单项文本——
    窗口隐藏时也能一眼看到还有几个主会话回合结束待查看（命令已加入 `build.rs`
    `commands(&["open_in_browser", "set_tray_unread"])` 与 capability
    `"allow-set-tray-unread"`）。
   - **远程拉起（`dsh-smon://` 深链协议）**：每次启动（`setup`）用 `reg.exe` 在
     HKCU 注册 `dsh-smon://` URL 协议（`URL Protocol` 标记 + `DefaultIcon` +
     `shell/open/command` 指向当前 exe 与 `%1`，幂等、无需安装器、移动/更新 exe
     后下次启动自动重注册；注册失败不影响应用本体）；网页配置面板打开「桌面端
     会话监控」开关时经**隐藏 iframe** 导航 `dsh-smon://show` 交给系统——应用未
     运行则由 Windows 启动（`std::env::args()` 检测到协议参数 → `setup` 里
     `show_widget` 直接显示窗口，不走「启动即进托盘」），已运行则经
     single-instance 插件回调唤出窗口（无需改 webview 导航/ACL）。
- 构建：`desktop/dsh-session-desktop` 下 `npm i` 后
  `npx tauri build --no-bundle`（cargo release + tauri-build 嵌入图标/manifest）；
  `npx tauri icon <png>` 从 `icon-source.png` 再生成全套图标。首编需拉取 crates.io
  （数百个 crate，10–30 分钟）。运行前提：本机 Harness web 服务
  （`dsh web`，默认 127.0.0.1:3080）+ 会话监控插件 Host 半已挂载。

### 3.9 环境判定 / 桌面端适配工具模块（组件 30 / 31）

这两个模块都不是独立发布的包，随宿主包的客户端 bundle 一起进入 `lib/client.js`，因此
**不新增构建产物、也不注册任何插槽**（§5、§6 无需加行）：

- **`overlay-inset.ts`（组件 30，四份）**：`overlayTopInset(fallback)` 读壳公布的窗口
  chrome 带并把顶边下界抬到「带 + 20」。调用点分两类——**停靠位置**传自身边距
  （网页端 16/6px 不变，桌面端抬到带上），**拖动/持久化位置钳制与吸附判定**传 `0`
  （网页端与改动前逐像素一致，桌面端得到带高 + 20）。四份拷贝（balance / token-crit /
  session-monitor / card-container）除模块 docblock 外必须逐字节相同，
  `scripts/build.mjs` 会断言这一点并在漂移时让构建失败。详见
  [WIDGET-DEVELOPMENT.md](WIDGET-DEVELOPMENT.md) §2.6。
- **`environment.ts`（组件 31，两份）**：`detectEnvironment()` 用
  `window.__TAURI__` / `window.dshDesktop` 把宿主分成 `tauri` / `official-desktop` /
  `web`（前两者互斥，Tauri 优先），另含能力探针 `supportsSystemNotifications()` /
  `supportsAudioChime()`。**配置面板在渲染任何一项前先问它**：session-monitor 的 Tauri
  三项只在 `web` 渲染、官方桌面端整段「桌面」区换说明文案、`tauri` 内整区不渲染，缺失
  API 的行整行省略（`SessionSettings.tsx`）；小组件管理 tab 用它切换安装指引的 profile 取值
  （web 用 `<name>` 占位、桌面端直接写 `desktop`）与重启文案（`PluginsTab.tsx`）。
  两份拷贝（session-monitor / widget-manager）除模块 docblock 外必须逐字节相同，
  `scripts/build.mjs` 同样断言。详见 [WIDGET-DEVELOPMENT.md](WIDGET-DEVELOPMENT.md) §2.7。

### 3.10 容器可用性探针（组件 32）

- **`container-dock.ts`（四份：card-container / balance / token-crit / session-monitor）**：
  不是独立发布的包，随各包客户端 bundle 一起进 `lib/client.js`，**不新增构建产物、
  不注册任何插槽**（§5、§6 无需加行）。
- **要解决的问题**：「放入容器」按钮走 window 事件 `dsh.card-container.dock`，而该
  请求在容器**收不下**挂件时是静默 no-op——容器插件没装/没挂载，或容器在「小组件」tab
  被「关闭」（tab 用 priority **-1** 的影子条目赢下容器自己的 cell，容器插件仍挂载、
  只是不渲染）。点了没反应的按钮比没有按钮更糟，于是三个挂件在容器不可用时**整体不
  渲染该按钮**。
- **判定读台账，不读事件通道**：`card-container` 本身就是 `shell.overlay` 的一个条目，
  `isCardContainerIn(ctx.slots.entriesOfSlot('shell.overlay'))` 取它所在 cell 的**胜者**
  并检查 `priority ≥ 0`（`isCardContainerAvailable(ctx)` 是同一读法的便捷包装）。
  这正是容器控制器自己判断「我被关闭了、释放全部停靠影子」用的投影，所以按钮与容器
  的结论永远一致；容器 `SELF_ID` 也直接 alias 探针的 `CARD_CONTAINER_ID`，不会各写一份
  字面量。
- **响应式**：`CardContainerAvailability`（`getSnapshot` + `subscribe` 的
  `HostObservable<boolean>`）在 apply 里建一个实例并订阅 `shell.overlay` 台账
  （订阅随 fiber 销毁），经 `shell.overlay` 注册的 inject `hooks: { cardContainer }`
  以合成的 `useCardContainer` 选择器 hook 交给浮窗——「小组件」tab 上实时「关闭/添加」容器时
  按钮立即跟随，无需刷新。
- **四份拷贝**（唯一允许的差异是模块 docblock 的 `@module` 行）从
  `export const CARD_CONTAINER_ID` 起必须逐字节相同，`scripts/build.mjs` 会断言并在
  漂移时让构建失败。详见 [WIDGET-DEVELOPMENT.md](WIDGET-DEVELOPMENT.md) §2.5。

---

## 4. 依赖关系

```mermaid
graph LR
  BUNDLE[@dsh-plugins/dsh-widgets-plugin]
  BALANCE[@dsh-plugins/balance]
  UI_CRIT[@dsh-plugins/client-ui-token-crit]
  UI_SMON[@dsh-plugins/client-ui-session-monitor]
  UI_CARD[@dsh-plugins/client-ui-card-container]
  UI_RF[@dsh-plugins/client-ui-rainbow-flow]
  UI_MANAGER[@dsh-plugins/client-ui-widget-manager]

  BUNDLE --> BALANCE
  BUNDLE --> UI_CRIT
  BUNDLE --> UI_SMON
  BUNDLE --> UI_CARD
  BUNDLE --> UI_RF
  BUNDLE --> UI_MANAGER
  BALANCE -. peer（type-only） .-> UI_MANAGER
  BALANCE -. peer（type-only） .-> UI_CARD
  UI_CRIT -. peer（type-only） .-> UI_CARD
  UI_SMON -. peer（type-only） .-> UI_MANAGER
  UI_SMON -. peer（type-only） .-> UI_CARD
  UI_CARD -. peer（type-only） .-> UI_MANAGER
```

外部 peer 依赖（Harness 生态，`@deepseek-ai/*`）：

| 依赖 | 被谁需要 |
|---|---|
| `@deepseek-ai/cordis` | 全部 6 个可运行包 |
| `@deepseek-ai/cordis-plugin-loader` | balance、client-ui-session-monitor（peer：`loader/volatile-update` 事件 + `Fiber.entry`，用于 settings 命名空间与 volatile 重注册） |
| `@deepseek-ai/cosmokit` | balance、client-ui-session-monitor（deps：手写 `Config` 接口需要具名引用，避免 TS2742） |
| `@deepseek-ai/dsh-api-job-controller` | client-ui-session-monitor（client：`ctx.jobs` roster + `ctx.jobs.watchRows(id)` 引用计数流，取代已删除的 `SessionListState.jobsBySession`） |
| `@deepseek-ai/dsh-client-ui-workspace` | client-ui-session-monitor（client：`ctx.uiWorkspace.openSession(target)`，取代已删除的 `ctx.sessions.open`） |
| `@deepseek-ai/dsh-credentials` / `dsh-typert-protocol` | balance |
| `@deepseek-ai/dsh-settings` | balance、client-ui-session-monitor（`ctx.settings` 的 `SettingsForms` 类型合并 + Web 设置后端） |
| `@deepseek-ai/dsh-api-remotes` | balance（client） |
| `@deepseek-ai/dsh-client-ui-renderer` | 全部 6 个客户端包（`ctx.slots` 的 Context 合并，承接退役的 `dsh-client-runtime`） |
| `@deepseek-ai/dsh-client-store` | balance（`defineStore` / `createSnapshotStore` 等 store API） |
| `@deepseek-ai/dsh-token-meter` | client-ui-token-crit（**type-only**：`tokenUsage` / `contextPressure` 等投影键与 `TokenUsageProjection` 的类型来源；读的是 Host 推送的投影值，不需要该模块先加载；原浮窗/底栏/卡片经 `useSessions` 读 `tokenUsage`，0.3.0 原生面板经 `useProjection` 直接读当前会话的 `tokenUsage` 与 `contextPressure`） |
| `@deepseek-ai/dsh-session-projection` | client-ui-session-monitor（Host 半：`ctx.sessionProjections` 注册 `sessionMonitorTurnEnd` 投影单元 + 投影表类型面；**可选组合**，缺席时该注册跳过） |
| `zod` | balance（typert 生成产物）、client-ui-session-monitor（投影 state/wire schema，deps） |
| `@deepseek-ai/dsh-api-session-controller` | balance、client-ui-token-crit、client-ui-session-monitor（`ISessions` / `SessionListState` / `SessionSummary`） |
| `@deepseek-ai/dsh-client-ui-session` | balance（`mainView` 标签的类型合并）、client-ui-token-crit、client-ui-session-monitor、client-ui-rainbow-flow（会话作用域标准 prop） |
| `@deepseek-ai/dsh-client-ui-chat` | client-ui-rainbow-flow（`useChat` 实时会话快照） |
| `@deepseek-ai/dsh-client-ui-model-selection` | balance（**可选**：当前模型经 `ctx.get('modelDirectories')` 延迟读取，不在 inject / peer 里；缺席时看板显示「未选择模型」） |
| `@deepseek-ai/dsh-client-ui-layout` | balance、client-ui-token-crit、client-ui-session-monitor、client-ui-card-container、client-ui-widget-manager（`shell.overlay` 类型合并） |
| `@deepseek-ai/dsh-client-ui-conversation` | client-ui-rainbow-flow（`conversation.input.left` 类型合并） |
| `@deepseek-ai/dsh-client-locale` | balance、client-ui-token-crit（自有 NS `token-crit-panel`，原生会话面板分栏）、client-ui-session-monitor、client-ui-card-container、client-ui-widget-manager |
| `@deepseek-ai/dsh-client-ui-primitives` | client-ui-token-crit（client：原生会话面板分栏的图标 `IconLayersOutlineRegular` / `IconGaugeOutlineRegular` / `IconDatabaseOutlineRegular`，由壳的种子模块提供） |
| `@deepseek-ai/dsh-client-ui-session-panel` | client-ui-token-crit（**type-only**：官方 `conversation.session.panel.section` 槽与 owner props 声明；0.3.0 新增表面，缺席时注册等待该槽） |
| `@deepseek-ai/dsh-session` | client-ui-session-monitor（Host 半 `session/event` 类型） |
| `@deepseek-ai/dsh-client-ui-plugin-manager` | balance、client-ui-session-monitor、client-ui-card-container、client-ui-rainbow-flow（type-only：官方 Plugins 页的 `plugins.row.config` 槽契约，把各自配置面板挂到 bundle 行配置页，key 为 `<bundle 包名>#<行 id>`）、client-ui-widget-manager（type-only：`plugins.tab` 槽契约，贡献「小组件」tab 并声明 `widgets.config` 子槽） |
| `@deepseek-ai/dsh-client-ui-slots` | balance、client-ui-token-crit、client-ui-session-monitor、client-ui-card-container、client-ui-rainbow-flow、client-ui-widget-manager |
| `react` | balance、client-ui-token-crit、client-ui-session-monitor、client-ui-card-container、client-ui-rainbow-flow、client-ui-widget-manager |

---

## 5. 构建产物

`pnpm build`（`node scripts/build.mjs`）构建，产物全部进 `lib/`（gitignore，不提交）：
Host 半用 esbuild，浏览器半用 **Vite library mode**（与官方 deepseek-harness 的 Web
工具链一致）：

| 包 | Host 产物 | 浏览器产物 | 包装方式 |
|---|---|---|---|
| `@dsh-plugins/balance` | `lib/index.js`（ESM，外部化） | `lib/client.js` | ModuleLoader CJS + 内联 CSS（Vite lib mode + CSS Modules）；`lib/types/**` 由 `pnpm build` 内嵌的 tsc 步骤从 src 重新生成（js + d.ts + map）；`lib/typert.*` 为 typert codegen 产物，**已提交进 git**（仓库内无法重新生成，见 AGENTS.md），`pnpm build` 不重建 |
| `@dsh-plugins/client-ui-token-crit` | `lib/index.js`（空 apply 壳） | `lib/client.js` | ModuleLoader CJS + 内联 CSS |
| `@dsh-plugins/client-ui-session-monitor` | `lib/index.js`（Host 半：`turn/end` 原因跟踪 + 状态/快照/挂件页路由；**`widget-page.html` 经 esbuild `text` loader 内联**） | `lib/client.js` | ModuleLoader CJS + 内联 CSS |
| `@dsh-plugins/client-ui-card-container` | `lib/index.js`（空 apply 壳） | `lib/client.js` | ModuleLoader CJS + 内联 CSS |
| `@dsh-plugins/client-ui-rainbow-flow` | `lib/index.js`（空 apply 壳） | `lib/client.js` | ModuleLoader CJS + 内联 CSS |
| `@dsh-plugins/client-ui-widget-manager` | `lib/index.js`（ESM，空 apply 壳） | `lib/client.js` | ModuleLoader CJS + 内联 CSS |
| `@dsh-plugins/dsh-widgets-plugin` | —（仅 `cordis.patch.yml`） | — | — |

外部化清单：`@deepseek-ai/*`、`@dsh-plugins/*`、`zod`、`react`、`react/*`
（client bundle 会**内联 zod**——ModuleLoader 模块表没有 zod factory，见
`scripts/build.mjs` 的 `EXTERNAL_CLIENT`）。

> `pnpm build` 末尾会做 **exports 完整性校验**：每个 `exports` 目标文件（default + types 条件）
> 必须存在，缺失即构建失败（CI 亦如此）——防止「tarball 缺文件但 CI 绿」的静默损坏。
> 同一处还会断言三组「每包一份」工具模块的拷贝逐字节一致：四份 `overlay-inset.ts`
> （组件 30，从 `let cachedKey` 起）、两份 `environment.ts`（组件 31，从
> `/** Which shell hosts this page. */` 起）、四份 `container-dock.ts`（组件 32，从
> `export const CARD_CONTAINER_ID` 起，仅模块 docblock 的 `@module` 行可不同）；
> 这三个模块都内联进既有 `lib/client.js`，不新增产物。

---

## 6. 插槽注册汇总

| 插槽 | id | order | 注册方（包） | 组件 |
|---|---|---|---|---|
| `shell.overlay` | `balance` | 100 | balance | `BalanceWidget` |
| `shell.overlay` | `token-crit` | 50 | client-ui-token-crit | `TokenCritWidget` |
| `shell.bottom` | —（single 槽无 id） | priority **1** | client-ui-token-crit | `BottomMeter`（当前会话词元用量底栏，默认关；官方 inspector 以 priority 0 占位时被遮蔽） |
| `conversation.session.panel.section` | `token-crit-usage` | 110 | client-ui-token-crit | `SessionPanelSection`（官方会话面板的「Token 用量」分栏；session 作用域 list 槽；关闭浮窗时同步隐藏，停靠不隐藏） |
| `shell.overlay` | `session-monitor` | 90 | client-ui-session-monitor | `SessionMonitorWidget` |
| `shell.overlay` | `card-container` | 20 | client-ui-card-container | `CardContainerWidget`（声明子槽 `widgets.card`） |
| `shell.overlay` | `balance` / `token-crit` / `session-monitor` | priority -1（影子） | client-ui-widget-manager | `ShadowWidget`（禁用时隐藏挂件） |
| `shell.overlay` | 任意已停靠挂件 | priority -2（影子） | client-ui-card-container | `ShadowWidget`（停靠时隐藏浮窗） |
| `plugins.tab` | `widgets` | 50 | client-ui-widget-manager | `WidgetsPluginsTab`（「插件」页的「小组件」tab；同一注册**声明**子槽 `widgets.config`） |
| `widgets.config` | `balance` | 0 | balance | `BalanceSettings`（tab 行「配置」弹窗内容） |
| `widgets.config` | `session-monitor` | 0 | client-ui-session-monitor | `SessionSettings`（tab 行「配置」弹窗内容） |
| `widgets.config` | `card-container` | 0 | client-ui-card-container | `CardContainerSettings`（tab 行「配置」弹窗内容） |
| `widgets.config` | `rainbow-flow` | 0 | client-ui-rainbow-flow | `RainbowFlowSettings`（tab 行「配置」弹窗内容） |
| `widgets.card` | `token-crit` | 0 | client-ui-token-crit | `TokenCritCard`（本包自卡，标准 `useSessions` 读 token 用量） |
| `widgets.card` | `session-monitor` | 0 | client-ui-session-monitor | `SessionMonitorCard`（本包自卡，标准 `useSessions` 读忙碌会话数） |
| `widgets.card` | `balance` | 0 | balance | `BalanceCard`（本包自卡，余额控制器 `useBalance` 读实时余额；槽级注入面 `CardSlotInject`：useContainer + dock/undock；标准接入规范见 WIDGET-DEVELOPMENT.md §2.5；容器无内置卡片，未注册的挂件走占位卡） |
| `shell.overlay` | `balance` / `token-crit` / `session-monitor` | label thunk | balance / client-ui-token-crit / client-ui-session-monitor | 各自注册 `label`（thunk）——卡片容器托盘/卡片头优先读它作为显示名 |
| `conversation.input.left` | `rainbow-flow-glow` | 99 | client-ui-rainbow-flow | `RainbowFlowGlow`（彩虹流光：呼吸彩虹光晕，明暗脉动节奏随 token 速率） |
| `conversation.input.left` | `rainbow-flow-toggle` | 100 | client-ui-rainbow-flow | `RainbowFlowToggle`（开/关开关 + 运行状态点） |
| `conversation.input.right` | `rainbow-flow-send` | 150 | client-ui-rainbow-flow | `RainbowFlowSend`（发送/停止按钮液态玻璃美化 + 动态效果，探针把按钮状态镜像到输入卡 `data-rf-send`） |
| `remote` | balance Remote | — | balance（client 半） | `balance/query` + `balance/list` |
| `webServer` | `/_dsh/balance/settings` | — | balance | `BalanceWebBackend` |
| `webServer` | `/_dsh/session-monitor/status` | — | client-ui-session-monitor | turn/end 结束原因 + 执行中工具（`tools`）+ 累计轮次（`rounds`）（浏览器半 + 桌面挂件轮询） |
| `webServer` | `/_dsh/session-monitor/sessions` | — | client-ui-session-monitor | 桌面快照 JSON（`buildDesktopSnapshot` + `tools`/`rounds`，桌面挂件轮询） |
| `webServer` | `/_dsh/session-monitor/widget` | — | client-ui-session-monitor | 独立挂件页 HTML（桌面壳加载；esbuild `text` loader 内联进 Host bundle） |
| `webServer` | `/_dsh/session-monitor/settings` | — | client-ui-session-monitor | 共享设置存储（插件 Config 条目的 `settings` volatile 字段，命名空间 = profile 条目原始 id `ui-session-monitor`；GET 带 `X-DSH-Settings-Revision`，POST 可带同头做 CAS，冲突 409 `settings-conflict`；桌面直读直写 + 网页客户端半按 delta 镜像） |
| `webServer` | `/_dsh/session-monitor/notifications` | — | client-ui-session-monitor | 通知 inbox 全量快照（`NotificationStore`，持久化到同一条目的 `inbox` volatile 字段；ack/resolve 立即落盘；读取时隐去已归档会话的记录） |
| `webServer` | `/_dsh/session-monitor/notifications/ack` | — | client-ui-session-monitor | inbox 已读确认（`{ ids }` / `{ sessionId }` / `{ all }`） |
| `webServer` | `/_dsh/session-monitor/events` | — | client-ui-session-monitor | 网页半 interaction relay（question / plan-review open/closed） |
| `webServer` | `/_dsh/session-monitor/jump` | — | client-ui-session-monitor | 桌面→网页跳转队列（POST 入队/消费/存活心跳，GET 查状态，30s TTL） |
| `webServer` | `/_dsh/session-monitor/jump/poll` | — | client-ui-session-monitor | 桌面→网页跳转队列长轮询（GET 挂起直到有跳转或 25s 超时，后台标签页轮询不受限） |

---

## 7. 维护清单

**新增组件（按 AGENTS.md 第 4 节与 [WIDGET-DEVELOPMENT.md](WIDGET-DEVELOPMENT.md) 后）：**

- [ ] 在「组件总览」加一行（类型、所属包、呈现位置）
- [ ] 若发布新包：更新「发布包清单」+ 版本号与其余包对齐
- [ ] 若新增插槽注册：更新「插槽注册汇总」（注意 order 冲突）
- [ ] 若新增 Provider：更新 3.1 的厂商表（端点/路由/凭据/币种）
- [ ] 若新增浏览器产物：在 `scripts/build.mjs` 照抄 client bundle 段落，并更新「构建产物」
- [ ] 若新增带配置的小组件：把配置面板注册进管理器声明的 `widgets.config` 槽
  （`ctx.slots.inject('widgets.config', …)`，条目 id = 挂件 id），「小组件」tab 即自动显示
  「配置」按钮并在弹窗中渲染
- [ ] **必做**：在管理器目录（`widget-manager/src/client/widgets.ts` + 其 `locales.ts`
  键）登记该挂件——「小组件」tab 只投影目录内的 id，未登记的挂件在页面上**完全不出现**
  （不列出、不能启用/停用，见 `WIDGET-DEVELOPMENT.md` §2.2）
- [ ] 若要让配置面板也出现在 harness 官方 **Plugins 页**的行上：额外注册
  `plugins.row.config`（key `<bundle 包名>#<行 id>`，`view: 'summary' | 'page'`），
  type-only 依赖 `@deepseek-ai/dsh-client-ui-plugin-manager`（peer，**不进
  `dsh.client.inject`**——那是硬到达依赖，我们运行期不 require 它）
- [ ] 若要在卡片容器里提供自己的紧凑卡片：按 `WIDGET-DEVELOPMENT.md` §2.5 的
  标准适配器规范注册 `widgets.card`（条目 id = `shell.overlay` id、priority
  默认 0），并在 peerDependencies 加 `@dsh-plugins/client-ui-card-container`
  （type-only）；需要占多列时给组件设静态 `spec`（small/medium/large）；
  显示名优先在 `shell.overlay` 注册 `label`（thunk）；需要时实现
  `CardSlotInject`（useContainer / undock）；浮窗加「放入容器」按钮可 dispatch
  `dsh.card-container.dock` 事件，**但必须按组件 32 的 `container-dock.ts` 探针
  隐藏**（容器没装或在「小组件」tab 被关闭时该请求是静默 no-op，按钮不能留在那儿点了没反应；
  拷贝该文件并在 apply 里 `new CardContainerAvailability(ctx)`，经 inject
  `hooks` 用 `useCardContainer` 取值，见 `WIDGET-DEVELOPMENT.md` §2.5）；
  不注册卡则容器显示占位卡
- [ ] **若新增/改动浮窗定位**：顶边下界必须走各包 `src/client/overlay-inset.ts` 的
  `overlayTopInset()`（角停靠样式、拖动钳制、持久化位置钳制、吸附判定四处），否则在
  官方桌面端会钻到 Windows 标题条/ macOS 红绿灯下面（见 `WIDGET-DEVELOPMENT.md` §2.6）
- [ ] **若配置面板里有只在某个宿主环境生效的项**（如 Tauri 挂件专属开关）：从
  session-monitor 或 widget-manager 拷一份 `src/client/environment.ts`，在面板里按
  `detectEnvironment()` / 能力探针过滤，**不要渲染当前环境无法生效的开关**；
  两份以上拷贝由 `scripts/build.mjs` 断言逐字节一致（见 `WIDGET-DEVELOPMENT.md` §2.7）
- [ ] 若改动 `@dsh-plugins/balance` 的 Remote 线协议：同步重新生成 `lib/typert.*`
  （typert codegen，build.mjs 不重建；仓库内无生成工具，需从上游生成后提交，
  见 AGENTS.md 第 3 节）
- [ ] 若重命名/新增余额相关包：同步更新 `dsh-client-ui-widget-manager/src/client/widgets.ts`
  目录里的 `packageName`
- [ ] 补双语 README + `README.i18n.yaml`（hash 用 `git hash-object` 重算）
- [ ] 若改会话监控 Host 半路由/挂件页：改 `src/widget-page.html` 后 `pnpm build`
  并重启 `dsh web`；**官方桌面端（Electron）用同一份 bundle**——bundle 栈改动要重启
  桌面端，装包见 AGENTS.md「DSH 桌面端（Electron）」；自建 Tauri 壳行为改动在
  `desktop/dsh-session-desktop/src-tauri/`，重新 `npx tauri build --no-bundle`
- [ ] 若改桌面壳与挂件页的通信：同步 `capabilities/default.json` 权限
  （`remote.urls` 放行 127.0.0.1；新增窗口命令需确认是否要加权限条目）

**发布前：**

- [ ] `pnpm build` 让 `lib/` 产物跟上（CI 断言 build 后 git 干净）
- [ ] `pnpm -r pack` 检查 tarball 内容（`workspace:*` 应被改写为实际版本）
- [ ] 改过 README 则同步双语对 + 更新 `README.i18n.yaml`
- [ ] 各包版本一致；打 `v*` tag 触发 publish.yml（需 `NPM_TOKEN`）

**同步（已废弃）：**

- `scripts/sync.mjs` 已删除，余额源码**不再从 deepseek-harness 同步**（上游结构已
  重构）。上游若有余额改动，需人工搬移并做「三合一」适配（Host apply 合并、client
  合并、跨包 import 改相对 import）。

---

## 8. 版本与状态

| 项 | 值 |
|---|---|
| 包版本 | 0.1.0（7 包一致） |
| 官方 API 基线 | `@deepseek-ai/*` **0.4.0-rc.1**（桌面端随包运行时同为 0.4.0-rc.1；本机访问 registry.npmjs.org 元数据一度滞后仍报 0.3.0-rc.4，registry.npmmirror.com 的 `latest`/`next` 已指向 0.4.0-rc.1。peer 范围 `^0.4.0-rc.1`，`@deepseek-ai/cordis` `^4.3.0`、`@deepseek-ai/schemastery` `^3.21.0`、`@deepseek-ai/cordis-plugin-loader` `^1.3.0`、`@deepseek-ai/cosmokit` `^1.11.0`，`zod` 精确 `4.6.6`，客户端 peer `react` `^19.3.1`）。0.2.0 → 0.2.1 的 Host/线协议面与本仓库消费的客户端 API 未变，迁移落在依赖 specifier、`dsh-invariants` 删除、chat-flow 槽锚点/折叠过渡态与 bundle `engines.dsh` 上；0.2.1-rc.2 → rc.3 → rc.5 均为同一元组内的依赖基线升级（零代码改动）；**0.2.1-rc.5 → 0.2.2-rc.1 是跨元组 minor 升级**：框架三方包整体升 minor（cordis 4.1.0 等），依赖图 2 换 2（新增 `dsh-fs-patch` / `dsh-official-bundles`，移出 `dsh-ptc-runtime` / `dsh-sandbox-policy`），`webServer.register()` 类型放宽为 `WebRoute \| WebResourceRoute`（本仓库唯一源码适配：session-monitor 的 `guardedRoute` 改用具名 `WebRoute`），Host/wire 其余面与客户端消费面（槽、props、`TextShimmer`、chat-flow DOM 契约、种子模块表）保持兼容；**0.2.2-rc.1 → rc.3 仍是同一元组内的升级**：harness 全线 zod 由 `4.4.3` 上调到精确 `4.6.6`（本仓库两个用 zod 的包同步钉版本），依赖图新增 `@deepseek-ai/dsh-error`，无源码适配；**0.2.2-rc.3 → rc.5 同样是同一元组内的纯版本号升级**：349 个包里只有 16 个有 `lib/` 差异、且都不在本仓库消费面上（另有 2 个平台可选二进制 `libreoffice-kit-{darwin-x64,win32-x64}` 未取全、本仓库不消费；`dsh-api-remotes` 只差 2 字符的 `sourceLocation`、`dsh-client-modules` 只差内嵌 commit 哈希，`dsh-host-webserver` / `dsh-settings` / `dsh-session-*` / `dsh-typert-*` / 全部客户端消费包逐字节相同），依赖图无进出、框架三方包与 `zod 4.6.6` 未变，无源码适配；**0.2.2-rc.5 → 0.3.0-rc.1 是跨 minor 元组的大版本升级**：框架三方包整体进 `cordis 4.2.0` / `schemastery 3.20.0` / `cosmokit 1.10.0` / `cordis-plugin-loader 1.2.0` 线，客户端运行时换 **React 19**（新增 `@deepseek-ai/dsh-client-ui-react` 行），依赖图 61 增 8 减（新增 `dsh-client-ui-*` 一批与 `dsh-session-data` / `dsh-session-store` 等会话栈包），本仓库必须改的四处是：`JSX.Element` → `React.JSX.Element`（React 19 删了全局 `JSX` 命名空间）、`useSessionStatus` 改注入 `@deepseek-ai/dsh-client-ui-session-status`、`sessionProjectionCache.cachedSnapshot()` 删除改 `ctx.sessionProjections.getProjectionsFromCache(header, ['sessionListMetadata'])`、裸 `/_dsh/*` 路由必须显式 `auth: routeAuth`（0.3.0 的 `WebRoute.auth` 默认 `required`，不声明一律 401）；另 `SessionSummary.cwd` 成为一等字段、`SessionOrigin` 扩为 `'subagent' | 'side' | 'rewind'`。详见 AGENTS.md「关键现状与坑」的「0.2.2-rc.5 → 0.3.0-rc.1 的 API 迁移」。`dsh-client-runtime` 已退役：`ctx.slots` 改由 `dsh-client-ui-renderer` 提供、store API 在 `dsh-client-store`；**0.3.0-rc.1 → 0.3.0-rc.2 是同一元组内的纯依赖基线升级**：依赖图 399 → 398（仅移出 `dsh-cua-bundle`），白名单 96 → 97（新增 `dsh-client-ui-session-status@0.3.0-rc.2`），框架版本线与 `zod 4.6.6` 不变；无源码改动，typecheck / build / pack 与隔离实例实测通过；仅 `dsh-client-ui-plugin-manager` 新增 `plugins.item.control` 槽与 `pluginNavigation.openItem()`（本仓库未消费），Host/wire 与其余客户端消费面兼容，`lib/typert.*` 无需重生成。详见 AGENTS.md「关键现状与坑」的「0.3.0-rc.1 → 0.3.0-rc.2 的 API 迁移」。**0.3.0-rc.2 → 0.3.0-rc.3 是同一元组内的依赖基线升级**：两版依赖图各 398 个包、无增无减，白名单保持 98 条（92 条 rc.3 DSH + 6 条框架）；fresh resolve 把框架补丁推进到 `cordis 4.2.1` / `cordis-plugin-{group,include,loader} 1.2.1` / `cosmokit 1.10.1` / `schemastery 3.20.1`（`zod` 仍精确 `4.6.6`、`react 19.3.1`），`pnpm peers check` 无问题。本仓库无需源码适配（上游新增的限时提问/审批倒计时、CUA/app-cast 等行为均不在本仓库消费面），`pnpm typecheck` / `build` / `pack --dry-run` 与隔离 `DSH_HOME` 的 0.3.0-rc.3 实例实测通过（HTTP 14/14、Playwright 浏览器 20/20）。唯一有变化的直接依赖 `dsh-api-remotes` 仅在生成物中为 `userQuestions/watchTimeout` / `holdTimeout` 新增惰性 codec，本仓库消费面逐字节兼容；种子模块表仍 11 项，`lib/typert.*` 无需重生成。详见 AGENTS.md「关键现状与坑」的「0.3.0-rc.2 → 0.3.0-rc.3 的 API 迁移」与桌面端实测验收第 13 条。**0.3.0-rc.3 → 0.3.0-rc.4 是同一元组内的依赖基线升级**：两版依赖图各 398 个包、无增无减，白名单保持 98 条（92 条 rc.4 DSH + 6 条框架）；fresh resolve 框架版本线不变（`cordis 4.2.1` / `cordis-plugin-{group,include,loader} 1.2.1` / `cosmokit 1.10.1` / `schemastery 3.20.1`，`zod 4.6.6`、`react 19.3.1`），`pnpm peers check` 无问题。本仓库无需源码适配：364 个 in-scope 包里 9 个 `lib/` 有差异，其中 7 个只差内嵌版本/commit 号，真实行为增量只有 `dsh-tool-bash`（执行/回放接受的 `description` 改为可选，模型 schema 仍必填）与 `dsh-client-ui-tool`（终端卡片据此判定持久/一次性 shell），均非本仓库依赖；28 个直接声明的包中 24 个 `lib/` 逐字节相同、4 个框架包两版同为 `alpha.4`，种子模块表仍 11 项，`lib/typert.*` 无需重生成。`pnpm typecheck` / `build` / `pack --dry-run` 与隔离 `DSH_HOME` 的 0.3.0-rc.4 实例实测通过。详见 AGENTS.md「关键现状与坑」的「0.3.0-rc.3 → 0.3.0-rc.4 的 API 迁移」与桌面端实测验收第 14 条。**0.3.0-rc.4 → 0.4.0-rc.1 是跨 minor 元组升级**：仓库 lockfile 的 `@deepseek-ai/*` 包 86 → 87（新增 `dsh-session-search`），`pnpm-workspace.yaml` 白名单 98 → 99 条；框架按桌面端运行时升 `cordis 4.3.0` / `cordis-plugin-{group,include,loader} 1.3.0` / `cosmokit 1.11.0` / `schemastery 3.21.0`，`zod` 仍 4.6.6、`react` 19.3.1；root `typescript` specifier 由 `^5.5.0` 提到 `^5.9.3`（5.5.2 不支持 tsconfig.build 的 `rewriteRelativeImportExtensions`）。源码适配两处：彩虹流光不再读已删除的 `ChatSnapshot.legacy`（改从键控节点 `assistant-step` / `tool-call` 派生流式文本长度与运行中工具数），余额插件把关联服务键 `remote.balance` / `remote.account` 改为 cordis 4.3 的 `remote:balance` / `remote:account`；另 balance 的 `listConfigurableProviders().find(...)` 回调补显式类型以修复单包 build 的隐式 any。`dsh-api-session-controller`（`search` → `searchStream`、`/client/directories` 移除、`ISession.workingDirectory` 等新面）、`dsh-api-job-controller`（roster 排除已附加前台任务）、`dsh-client-ui-plugin-manager` 改版、`dsh-workspace` 存储 v3 / environments 均与本仓库消费面兼容；`lib/typert.*` 无需重生成。`pnpm typecheck` / `build` / `pack --dry-run` 与隔离 `DSH_HOME` 的 0.4.0-rc.1 实例实测通过（HTTP 14/14、浏览器 20/20）。详见 AGENTS.md 迁移小节与实测验收第 15 条。 |
| 语言约定 | 根文档中文；包 README 双语对 + `README.i18n.yaml` hash 凭据 |
| 桌面端基线 | 官方 Electron 桌面端，随包运行时同为 **0.4.0-rc.1**（安装目录随机器而异：本机为 `D:\DeepSeek Harness`，历史示例是 `F:\DeepSeek-Harness-Desktop`；profile `desktop`，默认端口 19387，应用文档来源 `dsh-app://app/`）。bundle 与 `dsh.client` 行与 Web 端完全一致；差异只在安装位置与浮窗顶栏避让（组件 30/31），见 AGENTS.md「DSH 桌面端（Electron）」 |
| CI | install → build → pack → git diff 干净（ci.yml）；`v*` tag 发布（publish.yml） |
