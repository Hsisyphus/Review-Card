# ReviewCard — 需求决议与实现对照

> 用户给出的需求模板中所有括号空项均已在 v1.2.0 中选定并实现；本文是填写后的规格。实现代码见 `src/`，使用说明见 [README.md](README.md)。

## 一、插件基本信息

| 项目 | 决策 / 实际值 |
|---|---|
| 插件名称 | **ReviewCard** |
| 插件 ID | **`review-card`** |
| 最低 Obsidian 版本 | **`1.7.2`**（`manifest.json` 中 `minAppVersion`，与所用 `Workspace.revealLeaf` API 一致；实机验证环境为 `1.15.1`） |
| 是否发布到社区插件市场 | **是，已发布上架**。目录：<https://community.obsidian.md/plugins/review-card>；分类标签 Flashcards（主）、Review、Research；可通过目录 Add to Obsidian 或在社区插件浏览器搜索 ReviewCard 安装，也可从 GitHub Release 手动安装 |
| 界面语言 | **中文（简体）** |
| 版本 | `1.2.0` |
| 作者 | `Hsisyphus` |

## 二、核心功能需求

### 1. 打卡功能

- **触发方式**：命令面板命令「`ReviewCard：学习打卡 / 复习当前笔记`」；文件列表/标签页中 Markdown 文件的右键菜单「`ReviewCard：学习完成打卡` / `ReviewCard：复习这篇笔记`」；复习总览侧栏卡片的「复习打卡」或「提前复习」按钮。**左侧功能区「日历勾」图标不用于打卡，它的功能是打开复习总览。**
- **打卡对象**：当前打开的 Markdown 笔记；或通过文件右键菜单指定的库内任意 Markdown 文件；侧栏中每张卡对应其 `notePath`。不按标签筛选，也不批量导入文件夹。
- **打卡后记录**：
  - `notePath`（键也是库内相对路径）
  - `firstLearnedAt` 首次学习时间
  - `lastReviewedAt` 上次学习/复习时间
  - `nextReviewAt` 下次应复习日期
  - `intervalIndex` 当前间隔档位下标
  - `reviewCount` 累计打卡次数（含首次学习）
  - `lapseCount` 累计「忘记」次数
  - `lastRating` 最近评价（首次学习为 `learned`）
  - `lastIntervalDays` 当前采用的间隔天数
  - 另有 `activity[YYYY-MM-DD]` 记录每天打卡次数（用于连续打卡与热力图）。
- **同一笔记多次打卡**：**允许**。首次为学习打卡（创建卡片、按第 1 档排期）；之后每次都是复习打卡，必须选择「记得 / 模糊 / 忘记」，每次都会使 `reviewCount + 1` 并更新排期。也支持对未到期笔记「提前复习」，以今天为基准重新排期。

### 2. 遗忘曲线调度

- **间隔序列**：默认 **`1 天 → 3 天 → 7 天 → 14 天 → 30 天 → 60 天`**，`intervalIndex` 为 `0..5`。设置页可改为任意严格递增的正整数序列：逗号/中文逗号/顿号/分号/空格/换行分隔，每项 `1–3650`，最多 50 项；非法输入即时提示且不保存；可一键恢复默认。
- **下次复习时间计算规则**：
  - 纯函数 `createReviewCard(notePath, now, intervals)`：首次学习 `nextReviewAt = 本地日期(now) + intervals[0] 天的 00:00`。
  - 纯函数 `reviewCard(card, rating, now, intervals)`：
    - 「记得」：`nextIndex = min(i + 1, intervals.length - 1)`；已在最后一项则保持最长间隔。
    - 「模糊」：`nextIndex = i`，按当前间隔重新排期。
    - 「忘记」：`nextIndex = 0`。
    - 三种情况的 `nextReviewAt` 都是 `本地日期(now) + intervals[nextIndex] 天的 00:00`；`lastReviewedAt = now`，`reviewCount + 1`，写入 `lastRating` 与 `lastIntervalDays`。
  - 不把逾期天数累积到新间隔；提前/逾期复习都从今天的本地日历日重新起算。
  - 修改设置序列后，已有 `nextReviewAt` 不追溯改变；下一次评分开始用新序列，越界的旧下标会钳制到最后一项。
- **复习失败 / 忘记时**：用三档自评 **「记得」「模糊」「忘记」**；失败选「忘记」→ **重置到第一间隔（第 1 档，默认 1 天）** 并 `lapseCount + 1`。不存在单独的失败弹窗或手动重启按钮。
- **是否支持手动调整下次复习日期**：**否**（当前版本不提供界面；只通过评分自动排期；改系统时间/直接改 `data.json` 不属于支持的功能）。

### 3. 提醒功能

- **提醒方式**：
  - 启动 Obsidian 后由 `workspace.onLayoutReady` 检查；
  - 运行期间每分钟轮询（`registerInterval` + `setInterval`）刷新相对日期并检查；
  - 触发后弹出 **应用内汇总 `Notice`**（持续 20 秒），展示到期数量/逾期信息，并有「打开复习总览」「稍后 N 分钟」按钮；
  - 最左侧功能区的日历勾图标点击后调用 `activateView()` 打开右侧边栏 **复习总览**（`ItemView`，类型 `review-card-view`）；不再触发当前笔记打卡。总览同时展示现在要复习的到期/逾期卡片与按日期分组的未来安排；状态栏显示待复习数量，可点击打开总览；
  - 不使用操作系统原生通知、邮件、移动推送等外部提醒；应用未运行时不会在后台弹窗。
- **提醒频率**：**默认每天一次**自动汇总提醒，时间为本地 `08:00`（设置可用 `type=time` 修改）。当天启动晚于提醒时间则在启动检查时补发；到点时若在运行则一分钟内触发；同一天 `meta.lastReminderDate` 去重。若点击稍后，则在该次稍后到期时即使仍在同一天也会再弹一次（`meta.snoozedUntil`）。次日、新一轮待复习再次适用。
- **复习总览展示内容**：
  - 顶部统计：待复习数、已逾期数、连续打卡天数、今日打卡次数、已学卡片总数；
  - **现在要复习**（到期卡片）：笔记标题、库内路径、状态徽标（`已逾期 N 天`或`今天到期`）、`上次复习 YYYY-MM-DD HH:mm`、`当前间隔 N 天`、`已打卡 N 次`、忘记次数（>0 时）；操作「复习打卡」「打开笔记」；
  - **未来复习安排**：未到期卡片按本地到期日期分组（日期从近到远），每组标题显示相对时间（`明天`/`N 天后`）、`YYYY-MM-DD 周X`、该组张数；组内卡片显示标题、路径、当前间隔、打卡次数、「提前复习」；
  - 最近 8 周打卡热力图、累计打卡次数、图例。
- **是否支持「稍后提醒」**：**是**。默认稍后 **60 分钟**，可在设置页用滑块设为 `5–240` 分钟（步长 5）。点击后只更新 `meta.snoozedUntil = now + 分钟数`，不修改卡片到期日或复习总览计数；到期后再次弹出汇总提醒。

### 4. 数据存储

- **存储位置**：插件 **`data.json`**，即 `<库>/.obsidian/plugins/review-card/data.json`，通过 Obsidian `Plugin.saveData()` 持久化；不写笔记正文与 frontmatter，不使用独立数据库或原生文件。首次写入后出现。
- **是否跨设备同步**：**不单独实现**。数据随库的 `.obsidian` 配置目录；若用 Obsidian Sync/Git/网盘同步该目录，记录可到达其他设备；没有自建同步服务、账号或 CRDT 冲突合并，不建议两端离线同时修改。数据完全本地，无网络请求。
- **数据结构 / 字段**：
  - 顶层：`schemaVersion: 1`、`settings`、`cards`、`meta`、`activity`。
  - `settings`：`intervals: number[]`、`reminderEnabled: boolean`、`reminderTime: "HH:mm"`、`snoozeMinutes: number`、`showStatusBar: boolean`。
  - `cards: Record<notePath, ReviewCard>`：`notePath`、`firstLearnedAt`、`lastReviewedAt`、`nextReviewAt`、`intervalIndex`、`reviewCount`、`lapseCount`、`lastRating`、`lastIntervalDays`（时间为 epoch 毫秒）。
  - `meta`：`lastReminderDate: "YYYY-MM-DD" | null`、`snoozedUntil: number | null`。
  - `activity: Record<"YYYY-MM-DD", number>`：每天打卡次数。
  - 加载时 `normalizePluginData` 补默认值并过滤损坏数据；库内重命名/移动时 `vault.on("rename")` 自动更新卡片的 `notePath`；删除的笔记保留记录但不计入统计/提醒（设置页显示失效条数）。

## 三、交互与界面

- **功能区按钮与打卡入口位置**：最左侧功能区的日历勾按钮（`addRibbonIcon("calendar-check", "ReviewCard：打开复习总览", …)`）只负责打开复习总览，**不再将当前笔记加入复习计划**。学习/复习打卡入口为：**命令面板 + Markdown 文件右键菜单 + 复习总览侧栏按钮**。没有在笔记正文内注入按钮（不修改笔记）。
- **复习总览视图**：**右侧边栏 `ItemView`**，显示名 `ReviewCard 复习总览`，标题「复习总览」；由功能区图标、命令「打开复习总览」、提醒 Notice 按钮、状态栏文字、设置页「打开总览」按钮或面板右上角刷新打开/切回。包含「现在要复习」和按日期分组的「未来复习安排」，可同时看到当前与未来的全部复习内容。右上角「＋ 新建主题」与命令「新建自定义复习主题」打开创建弹窗；主题卡的「提前复习 / 重命名 / 移除」入口也在此视图。
- **自定义复习主题（v1.2.0）**：**是**。主题不需要、不会创建或关联笔记文件；名称去掉首尾空白并压缩连续空白，1–120 字符。添加即首次学习，默认 1 天后首次复习；之后与笔记卡完全共用间隔推进、三档评分、到期提醒、统计与热力图。可提前复习、重命名（保留 topicId、复习进度与日期）、经确认移除（仅删主题卡）。内部数据 schema v2：笔记卡 `kind:"note"` + `notePath`；主题卡 `kind:"topic"` + `topicId` + `title`，键 `topic:<id>`；旧数据自动补成笔记卡。
- **统计视图**：**是**，集成在复习总览侧栏顶部与底部，不另开独立页面：今日待复习数（`待复习`）、已逾期数、连续打卡天数、今日打卡次数、已学总卡片数、最近 8 周复习热力图与累计次数。
- **设置页**：**是**（`PluginSettingTab`，中文），包含：复习间隔序列（带实时解析预览/错误反馈/恢复默认）、启用到期提醒、每日提醒时间、稍后提醒时长、状态栏显示开关、复习总览（按钮「打开总览」）、立即检查提醒、数据与存储说明。

## 四、技术约束

- **开发语言与构建**：**TypeScript + esbuild**，采用 Obsidian 官方 sample plugin 的约定（`manifest.json`、默认导出 `Plugin`、`ItemView`、`Modal`、`PluginSettingTab`、`addCommand`、`addRibbonIcon`、`registerEvent` 等），自定义构建脚本 `esbuild.config.mjs`；同时提供 `tsconfig.json` 与 `package.json` 脚本。
- **是否使用第三方库**：**运行时零依赖**，仅 Obsidian 提供的 API 与原生 `Date` 能力；日期运算自己实现（无 dayjs/date-fns），无 UI 框架。开发期依赖：`obsidian` 类型、`esbuild`、`typescript`、`vitest`、`@types/node`。
- **兼容性**：`isDesktopOnly: false`，设计兼容 **桌面端与移动端**；避免 Node 运行时 API；实际验收在 Windows 桌面端 Obsidian `1.15.1`（Blue Topaz 主题、20px 字号）完成，移动端未实机测试。渲染使用 Obsidian 主题变量与 `color-mix` 色值，适配浅/深色主题。
- **代码风格与注释**：**中文函数级 JSDoc / 中文 UI 文案**；类型严格（`strict`、`noUncheckedIndexedAccess`、`noImplicitReturns` 等）；**核心调度、日期、统计、提醒、数据规整、UI、生命周期编排分离**：`src/core/*` 是不导入 `obsidian` 的纯函数，`now` 作为参数注入；`src/data/normalize.ts` 容错；`src/ui/*` 仅负责 DOM 与调用；`src/main.ts` 负责入口、提醒、持久化。想改曲线只需改 `core/scheduler.ts` 或设置里的间隔数组。
- **测试要求**：**Vitest 核心纯逻辑单元测试 + 实际 Obsidian 手动验收**。5 个测试文件，55 项通过：排期、日期边界、评分、自定义主题、设置解析、提醒判定、统计、按到期日期分组、热力图、数据归一化与旧数据兼容；实机验收清单及结果见 README 第 7 节。

## 五、交付物

已一次性完整交付，非分步：

- 项目根：仓库根目录（<https://github.com/Hsisyphus/Review-Card>）
- **完整目录结构、`manifest.json`、`src/main.ts`、`styles.css`、`README.md`、`SPEC.md`、测试、构建脚本、文档截图全部在该目录中**（目录树见 README 第 6 节）。
- 可直接安装的构建产物：根目录 `main.js`、`manifest.json`、`styles.css`。
- 发布仓库：<https://github.com/Hsisyphus/Review-Card>；GitHub Release 提供 `main.js` / `manifest.json` / `styles.css`。Obsidian Community Directory 已上架：<https://community.obsidian.md/plugins/review-card>（Flashcards / Review / Research）。安装步骤与使用说明见 [README.md](README.md)。
- 验收用临时笔记与测试数据已清理；仓库不包含用户真实笔记或真实复习数据。

## 六、验收标准对照

| 验收标准 | 实现与实测证据 |
|---|---|
| 学习一篇笔记并打卡后，记录本次学习时间并自动算下次日期 | 首次打卡弹窗显示 `首次间隔 1 天 → 下次 2026-12-20`；实际 `data.json` 写入 `firstLearnedAt=lastReviewedAt=打卡时刻`、`nextReviewAt=次日本地零点`、`intervalIndex=0`、`reviewCount=1`（2026-12-19 实机验证） |
| 到日期按选择提醒，待复习列表能看到该笔记 | 启动检查 + 每分钟轮询 + 每日到点一次性 Notice；实机模拟到期的卡片重启后：右上角汇总提醒出现，状态栏 `ReviewCard · 待复习 1`，侧栏红色卡片显示笔记名、路径、`已逾期 2 天`、上次复习、间隔、打卡次数（README 有截图） |
| 复习后按序列推进；忘记按规则重置或回退 | 纯逻辑测试覆盖全序列；实机从第 3 档「记得」→ 第 4 档 14 天 → 下次 `2027-01-02`；下一轮从第 4 档「忘记」→ 第 1 档 1 天 → 次日 `2026-12-20`，`lapseCount=1`；「模糊」单测保持原档 |
| 重启数据不丢；要求同步则跨设备一致 | 关闭并重启 Obsidian 后记录、统计与设置仍在（实机）；同步采用 `.obsidian` 随库同步，无额外云服务，未承诺并发冲突合并 |
| 结构清晰、核心与 UI 分离、便于修改间隔 | `src/core` 纯 TypeScript，无 Obsidian/DOM/系统时钟依赖；间隔为设置数组 + 单一 `reviewCard()` 纯函数；55 项单测自动验证 |
| 功能区图标打开复习总览（v1.1.0） | 点击最左侧日历勾图标直接打开右侧边栏「ReviewCard 复习总览」，不再弹出当前笔记打卡弹窗；总览同时显示「现在要复习」与按日期分组的「未来复习安排」；55 项单测通过；**v1.2.0 添加自定义主题**后再次实机验证新建、空名称校验、评分由 1 天 → 3 天、重命名保留进度、确认移除，原真实数据经哈希核对未改变（2026-12-21）。|
