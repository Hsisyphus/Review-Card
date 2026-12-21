# ReviewCard

**ReviewCard is a local-first, spaced-repetition review planner for Obsidian notes and custom study topics.** Check in after studying a note, or create a standalone custom topic that needs no note file. Rate each review as Remembered, Fuzzy, or Forgotten; ReviewCard schedules the next review with a configurable forgetting curve, sends in-app due reminders, and opens a Review Overview showing what is due now and what is coming up.

## Features

- **Review Overview**: click the calendar-check ribbon icon on the far-left toolbar (or run "ReviewCard: Open review overview") to open the right sidebar. "Due now" lists overdue and today's cards; "Upcoming reviews" groups future cards by due date and shows relative days, weekday, and card count.
- **Study check-in**: run "ReviewCard: Check in / review current note" for the active Markdown note, use the file context menu, or use the buttons inside the Review Overview.
- **Custom review topics**: click "New topic" in the Review Overview header or run "ReviewCard: Create custom review topic". A topic is stored only in plugin data and does not need or create any note file. It shares the same intervals, ratings, reminders, due/upcoming schedule, statistics, and heatmap as note cards. Topics can be reviewed early, renamed without losing progress, or removed with confirmation.
- **Flexible forgetting curve**: default intervals are 1, 3, 7, 14, 30, and 60 days; settings accept any strictly increasing positive integer sequence.
- **Three recall ratings**: Remembered advances one interval, Fuzzy keeps the current interval, and Forgotten resets to the first interval.
- **Due reminders and snooze**: an in-app daily summary notice after 08:00 local time by default, a background check every minute, a snooze action (60 minutes by default), and a status-bar due counter.
- **Statistics**: due count, overdue count, current streak, check-ins today, upcoming schedule, and an eight-week activity heatmap.
- **Local-only data**: review records live in the plugin's `data.json` inside the vault; note bodies and frontmatter are not modified. No network requests, no telemetry, no account, no third-party runtime dependency.

**Keywords / search tags**: Obsidian plugin, spaced repetition, flashcards, active recall, forgetting curve, review planner, study planner, custom topics, topic review, study topics, note review, study reminders, memory, learning, Simplified Chinese UI.

## 中文说明

**ReviewCard** 是一个本地优先的 Obsidian 插件：学完一篇笔记后打卡，插件按遗忘曲线安排下次复习；也可以新建不依赖笔记文件的自定义复习主题。到期时在应用内提醒，并在右侧边栏的「复习总览」里展示现在与未来需要复习的内容。

- 版本：`1.2.0`　插件 ID：`review-card`　作者：`Hsisyphus`　许可证：MIT
- 最低 Obsidian：`1.7.2`；`isDesktopOnly: false`
- 仓库：<https://github.com/Hsisyphus/Review-Card>
- 实机验证：Windows 桌面端 Obsidian `1.15.1` + Blue Topaz 主题；移动端尚未实机验证

![ReviewCard 复习总览：现在要复习与未来复习安排](docs/screenshots/overview-now.webp)

### 功能一览

- **复习总览**：点击最左侧功能区的**日历勾图标**（或命令「ReviewCard：打开复习总览」、点击状态栏文字）直接在右侧边栏打开。视图上半部是「现在要复习」的到期/逾期卡片，下半部按日期分组展示「未来复习安排」。
- **学习打卡**：打开任意 Markdown 笔记，在命令面板运行「ReviewCard：学习打卡 / 复习当前笔记」。也可以在文件列表右键笔记，或在复习总览里点「提前复习」。**左侧功能区图标只负责打开总览，不会给当前笔记打卡。**
- **自定义复习主题**：点击「复习总览」右上角的「＋ 新建主题」，或在命令面板运行「ReviewCard：新建自定义复习主题」。只需输入主题名称（最多 120 字符），不需要新建或关联任何笔记文件；添加时即按首次学习打卡排期（默认 1 天后）。主题与笔记共用全部间隔、三档评分、提醒、未来安排、统计与热力图；可在主题卡片上「提前复习」「重命名」或确认后「移除」，重命名不改变复习进度。
- **遗忘曲线排期**：默认间隔 `1 → 3 → 7 → 14 → 30 → 60` 天，可在设置页修改为任意严格递增的正整数序列。
- **三档自评**：复习时选择「记得 / 模糊 / 忘记」，每档都会在弹窗中先展示真实的下一间隔与下次日期，再写入数据。
- **到期提醒**：默认每天 `08:00` 后弹出一次应用内汇总提醒（当天启动较晚则启动后补发），后台每分钟检查一次；提醒可「稍后 60 分钟」。
- **状态栏角标**：桌面端状态栏显示 `ReviewCard · 待复习 N`，可点击打开复习总览，也可在设置中关闭。
- **本地持久化**：所有记录保存在插件 `data.json`，不写笔记正文、不改 frontmatter；Obsidian 重启后数据仍在。
- **隐私**：运行时无网络请求、无遥测、无可执行的外部依赖；只通过 Obsidian 库 API 读取库内笔记元数据与插件自身数据。

### 安装

#### 从 GitHub Release 手动安装（本地安装）

1. 打开 [最新 Release](https://github.com/Hsisyphus/Review-Card/releases/latest)。
2. 下载 `main.js`、`manifest.json`、`styles.css` 三个附件。
3. 在目标库根目录创建 `.obsidian/plugins/review-card/`，把三个文件放入：

   ```text
   <你的库>/.obsidian/plugins/review-card/
   ├── main.js
   ├── manifest.json
   └── styles.css
   ```

4. 启动或重新加载 Obsidian → **设置 → 第三方插件** → 打开 **ReviewCard**。若之前未启用过第三方插件，需要按 Obsidian 提示关闭受限模式。
5. 状态栏出现 `ReviewCard · 今日无待复习`，左侧功能区出现日历勾图标（悬停提示「ReviewCard：打开复习总览」）即安装成功。

`data.json` 会在第一次打卡后由 Obsidian 自动创建，不需要手动创建。

#### 从 Obsidian 社区目录安装

ReviewCard 已发布到 [Obsidian Community Directory](https://community.obsidian.md/plugins/review-card)，可在目录页面点击 **Add to Obsidian**，或在 Obsidian 中打开「设置 → 第三方插件 → 社区插件 → 浏览」搜索 **ReviewCard** 安装。目录同步新版本可能有延迟，也可以直接从 [GitHub Release](https://github.com/Hsisyphus/Review-Card/releases/latest) 手动安装。目录分类标签：**Flashcards / Review / Research**。

#### 从源码构建

```powershell
git clone https://github.com/Hsisyphus/Review-Card.git
cd Review-Card
npm ci
npm test
npm run build
```

`npm run build` 会执行 TypeScript 类型检查并用 esbuild 生成根目录 `main.js`。把 `manifest.json`、`main.js`、`styles.css` 复制到目标库的 `.obsidian/plugins/review-card/` 即可。

开发依赖：Node.js（验证环境 `24.24.0`）、`obsidian@1.16.0`（类型）、`esbuild@0.28.2`、`typescript@5.9.3`、`vitest@5.1.2`、`@types/node@24`。**运行时零第三方依赖**，仅用 Obsidian API 与原生 `Date`。

### 使用说明

#### 1. 学习一篇新笔记并打卡

1. 打开要学习的 Markdown 笔记。
2. 按 `Ctrl/Cmd + P` 打开命令面板，搜索 `ReviewCard` 并选择「学习打卡 / 复习当前笔记」；也可以在文件列表右键该笔记选择「ReviewCard：学习完成打卡」。左侧功能区图标只打开总览，不会给当前笔记打卡。
3. 弹窗显示这篇笔记的名称、**首次间隔**与**下次复习日期**。默认首次学习后 `1 天` 复习。
4. 点击「确认学习打卡」，右上角提示：`学习打卡成功 · 下次复习 YYYY-MM-DD（1 天后）`。

首次打卡会写入：

```text
firstLearnedAt  = 本次时间
lastReviewedAt  = 本次时间
nextReviewAt    = 本地日期 + 1 天当天的 00:00
intervalIndex   = 0
reviewCount     = 1
lastIntervalDays= 1
lapseCount      = 0
lastRating      = "learned"
```

#### 2. 到期提醒与稍后提醒

- 打开 Obsidian 后会在布局就绪时检查一次；此后每分钟检查。到达 `reminderTime`（默认 `08:00`）且存在到期卡片时，在右上角弹出一次汇总提醒。
- 提醒会写清「`N 篇笔记到期需要复习，其中 M 篇已逾期（最久 D 天）`」，并带两个按钮：**打开复习总览**、**稍后 60 分钟**。
- 「稍后」只推迟再次弹提醒，不改变 `nextReviewAt`，也不把卡片从复习总览移除。稍后到期后即使当天已提醒过也会重新弹出。
- 点击最左侧功能区日历勾图标、底部状态栏的 `ReviewCard · 待复习 N`，或运行命令「打开复习总览」，都会展开右侧边栏的总览视图；视图若已在侧栏则直接切回。
- 同一天自动提醒过一次不会重复；次日满足条件会再次提醒。手动调整提醒时间后插件会立即按新规则检查。

#### 3. 复习评分规则

在「现在要复习」卡片上点击「复习打卡」，或直接对当前笔记运行打卡命令，会打开评分弹窗。每个按钮右侧直接显示该选择对应的真实结果，然后才落盘：

| 你的选择 | `intervalIndex` | 下一间隔 | 下次复习日期 | 其他字段 |
|---|---|---|---|---|
| **记得**（顺利回忆） | `min(i + 1, 最后一项)` | 新档位对应天数 | 今天本地日期 + 新间隔天数，00:00 到期 | `reviewCount + 1`，`lapseCount` 不变 |
| **模糊**（有印象不牢固） | `i` 不变 | 当前档位天数 | 今天本地日期 + 当前间隔，00:00 到期 | `reviewCount + 1`，`lapseCount` 不变 |
| **忘记**（没想起来/记错） | 重置为 `0` | 第 1 档天数（默认 1 天） | 今天本地日期 + 第 1 档天数，00:00 到期 | `reviewCount + 1`，`lapseCount + 1` |

补充：

- 连续选择「记得」会依次走到 `1 → 3 → 7 → 14 → 30 → 60` 天；**到达最长间隔后保持 60 天**。
- 「模糊」按当前间隔重新起算，不升级也不回退。例如当前 7 天档，今天模糊后仍是 7 天后。
- 「忘记」从任意档位直接回第 1 档，并记一次 `lapseCount`。
- 到期日前也可以「提前复习」，以**今天**为基准重新排期，并在弹窗里提示原定日期；逾期复习同样以今天为基准加新间隔，不累加逾期天数。
- `reviewCount` 包含首次学习打卡；`firstLearnedAt` 只在首次写入；每次复习都更新 `lastReviewedAt`、`lastRating` 与 `lastIntervalDays`。
- 修改间隔序列后，已有卡片的 `nextReviewAt` 不追溯改变；从下一次评分开始按新序列计算，越界的旧 `intervalIndex` 会钳制到最后一项。
- 删除或移出库的笔记，其记录保留在 `data.json`；不会出现在总览、统计和提醒里，设置页会显示仍存在/失效条数；库内重命名或移动笔记时插件自动更新 `notePath`。

#### 4. 复习总览（右侧边栏）

视图显示名 `ReviewCard 复习总览`，内部标题「复习总览」。右上角刷新按钮立即重绘并检查提醒；数据变化时自动重绘。

- 标题下显示 `已学 N 张 · 现在与未来安排`（尚无卡片时提示从命令面板或右键菜单打卡）。
- 四项统计：**待复习**、**已逾期**、**连续打卡**、**今日打卡**（后两项来自 `activity`）。
- **现在要复习**：到期卡片按到期从早到晚排列。卡片显示笔记标题（点击打开）、库内相对路径、状态徽标（`已逾期 N 天` / `今天到期`）、上次复习时间、当前间隔、已打卡次数、忘记次数（有则显示）；底部按钮「复习打卡」「打开笔记」。没有到期卡片时给出下一张到期日或空状态引导。
- **未来复习安排**：全部未到期卡片按到期本地日期分组，日期从近到远；每组标题显示相对时间（`明天` / `N 天后`）、`YYYY-MM-DD 周X` 与该组张数。组内卡片显示笔记标题、路径、当前间隔、已打卡次数与「提前复习」按钮。
- **最近 8 周打卡**：7 行 × 8 列热力图，每格是本地日期，次数越多强调色越深（1、2–3、4–6、7+ 四档）；今日有描边，悬停可看当天打卡次数；下方有累计次数与图例。
- 连续打卡：今天已打卡则从今天往回数连续非零天数；今天未打卡则从昨天往回数；昨今都为零则 0。同一日多次打卡 `activity[date]` 累加。

向下滚动后的未来安排：同一到期日的多篇笔记归为一组，标题显示相对天数、日期、星期和张数。

![未来复习安排按日期分组](docs/screenshots/overview-future.webp)

#### 5. 设置页

**设置 → 第三方插件 → ReviewCard**（也可用设置搜索）：

| 设置项 | 默认值 | 说明 |
|---|---|---|
| 复习间隔序列（天） | `1, 3, 7, 14, 30, 60` | 支持逗号、顿号、分号、空格、换行分隔；必须严格递增的正整数，每项 1–3650，最多 50 项；非法输入即时显示中文错误且不保存；有「恢复默认」 |
| 启用到期提醒 | 开 | 关闭后不弹出提醒，但复习总览/状态栏仍在 |
| 每日提醒时间 | `08:00` | 本地时间 24 小时制；到点前不提醒；关闭期间错过会在下次启动补上 |
| 稍后提醒时长 | `60 分钟` | 滑块 5–240 分钟，步长 5 |
| 状态栏显示待复习数量 | 开 | 关闭后隐藏状态栏文字，仍可在侧栏/命令打开 |
| 复习总览 | 按钮 | 「打开总览」直接打开右侧边栏总览面板 |
| 立即检查提醒 | 按钮 | 按主动提醒规则检查一次（当天已提醒过不会重复） |
| 数据与存储 | 只读状态 | 显示总记录、仍存在的笔记数、存储路径与说明 |

### 数据与隐私

存储位置：`<库>/.obsidian/plugins/review-card/data.json`，由 Obsidian `Plugin.saveData/loadData` 管理。插件不写笔记正文、不写 YAML frontmatter、不需要单独数据库、不访问库外文件。首次打卡前文件可能不存在；加载时会做结构校验、补默认值并丢弃损坏卡片。

```json
{
  "schemaVersion": 1,
  "settings": {
    "intervals": [1, 3, 7, 14, 30, 60],
    "reminderEnabled": true,
    "reminderTime": "08:00",
    "snoozeMinutes": 60,
    "showStatusBar": true
  },
  "cards": {
    "path/to/note.md": {
      "notePath": "path/to/note.md",
      "firstLearnedAt": 1797646955777,
      "lastReviewedAt": 1797646955777,
      "nextReviewAt": 1797696000000,
      "intervalIndex": 0,
      "reviewCount": 1,
      "lapseCount": 0,
      "lastRating": "learned",
      "lastIntervalDays": 1
    }
  },
  "meta": { "lastReminderDate": "2026-12-19", "snoozedUntil": null },
  "activity": { "2026-12-19": 1 }
}
```

| 字段 | 类型 | 含义 |
|---|---|---|
| `cards` 的键 / `notePath` | string | 库内相对路径（含 `.md`）；重命名/移动时同步更新 |
| `firstLearnedAt` | epoch ms | 首次学习时间 |
| `lastReviewedAt` | epoch ms | 最近一次学习/复习时间 |
| `nextReviewAt` | epoch ms | 下次应复习日期的本地 00:00（到期判断 `<= now`） |
| `intervalIndex` | 0 起始整数 | 当前档位，对应 `settings.intervals[index]` |
| `reviewCount` | 整数 ≥ 1 | 累计打卡次数（含首次学习） |
| `lapseCount` | 整数 ≥ 0 | 选择「忘记」的累计次数 |
| `lastRating` | `learned` / `remembered` / `fuzzy` / `forgotten` | 首次学习为 `learned`，之后为最近评分 |
| `lastIntervalDays` | 正整数 | 最近一次排期采用的间隔天数 |
| `meta.lastReminderDate` | YYYY-MM-DD 或 null | 最近一次自动汇总提醒的本地日期，用于每天一次去重 |
| `meta.snoozedUntil` | epoch ms 或 null | 「稍后提醒」到期时间；到期后即使当天已提醒也会再次弹一次并清空 |
| `activity[YYYY-MM-DD]` | 整数 | 当天打卡次数，用于连续打卡与热力图 |

时间戳用毫秒保存，到期日期按评分当时机器的本地日历日计算并落在本地零点。**隐私声明**：插件运行时不发起任何网络请求，不收集遥测，不需要账号或付费，不读写 Obsidian 库之外的文件。数据完全在本地；如用户自行用 Git/网盘/Obsidian Sync 同步 `.obsidian` 配置目录，由同步工具负责传输与冲突处理，插件不参与，也不提供冲突合并。

### 项目结构

```text
Review-Card/
├── AGENT.md                    # 给后续 AI / 协作者的仓库约定
├── README.md
├── SPEC.md                     # 按需求模板逐项填写的规格与验收对照
├── LICENSE                     # MIT
├── manifest.json               # Obsidian 插件清单
├── main.js                     # esbuild 生产构建产物（安装用）
├── styles.css                  # 安装用样式（前缀隔离，Blue Topaz 适配）
├── versions.json
├── package.json / package-lock.json
├── tsconfig.json
├── esbuild.config.mjs
├── docs/screenshots/           # 总览、评分弹窗、设置页、未来安排截图
├── dist/                       # 本地交付归档（Git 仓库中可重新生成）
├── src/
│   ├── main.ts                 # 插件生命周期、命令/入口、提醒、持久化编排
│   ├── core/                   # 不依赖 Obsidian 的纯逻辑
│   │   ├── types.ts            # ReviewCard / Settings / PluginData 类型
│   │   ├── date.ts             # 本地日期、差日、到期零点、提醒时间
│   │   ├── scheduler.ts        # createReviewCard / reviewCard / previewReview
│   │   ├── reminder.ts         # shouldSendReminder 提醒判定
│   │   ├── stats.ts            # 到期分组、按日分组、连续打卡、热力图、统计
│   │   └── settings.ts         # 默认设置、间隔校验与解析
│   ├── data/normalize.ts       # loadData 未知数据规整/容错
│   └── ui/
│       ├── review-view.ts      # 右侧「复习总览」ItemView（笔记 + 自定义主题）
│       ├── review-modal.ts     # 首次打卡 / 通用复习评分 Modal
│       ├── topic-modal.ts      # 新建/重命名自定义主题与移除确认
│       └── settings-tab.ts     # 中文设置页
└── tests/                      # Vitest 纯逻辑测试（5 文件 55 项）
    ├── scheduler.test.ts (15)   settings.test.ts (17)
    ├── reminder.test.ts (5)     stats.test.ts (11)
    └── normalize.test.ts (7)
```

**核心调度逻辑与 UI 分离**：`src/core` 全部是纯函数，不导入 `obsidian`，不读取系统时间（`now` 由参数注入）。要改间隔规律只需改 `src/core/scheduler.ts` 或设置项；要更换存储/UI 不用动调度。

### 开发与测试

```powershell
npm ci
npm test             # vitest run：55 项测试
npm run typecheck    # tsc --noEmit
npm run lint         # 官方 eslint-plugin-obsidianmd 检查
npm run build        # typecheck + 生产构建 main.js
npm run dev          # 监听 src/ 重新构建（开发用）
```

自动化测试覆盖：首次学习排期（次日零点、跨年、闰日）；记得逐档推进到最长档并保持；模糊保持当前档；忘记重置并累计次数；纯函数不可变；自定义序列与越界下标；自定义主题创建、名称规则、主题与笔记共用评分、主题身份在预览/复习后保留、混合队列统计；设置输入解析边界；提醒每日一次/跨日/稍后到期补发；逾期与未来描述；未来按本地日期分组；连续打卡、热力图与统计；`normalizePluginData` 容错与 schema v1 → v2 兼容迁移。

实机验收（Windows Obsidian 1.15.1 + Blue Topaz，使用合成测试笔记/数据，验收后已清理）覆盖：首次打卡与排期、重启持久化、到期提醒、稍后提醒及到点再弹、记得/模糊/忘记评分与字段、设置页修改间隔并恢复、删除/重命名、以及 **1.1.0 功能区按钮打开复习总览而不打卡**。**1.2.0 实机验证**：命令面板与总览头部均可新建自定义主题；空名称提示「主题名称不能为空」；创建后显示在「未来复习安排」并带「自定义主题」标识；「提前复习」弹窗显示主题名称，选择「记得」后由间隔 1 天 → 3 天、打卡 1 → 2 次、下次日期为 2026-12-24；「重命名」后新名称生效且间隔/打卡次数/下次日期不变；「移除」有二次确认且移除后只保留原笔记卡。测试前真实 `data.json` 的 SHA-256 在恢复后完全一致，未改笔记正文。

### 已知边界

- 自定义主题只保存名称、排期与复习统计，不保存主题正文；需要正文的内容请继续使用 Markdown 笔记卡。
- 不提供手动改下次复习日期、暂停卡片、导入/导出界面（可备份 `data.json`）；评分自动排期覆盖核心需求。
- 提醒是 Obsidian 内 Notice + 状态栏 + 侧边栏；Obsidian 未运行时不会弹系统级通知，也没有邮箱/移动推送。
- 移动端 `isDesktopOnly: false`，不依赖 Node/Electron；状态栏在移动端可能不显示。移动端未实机验证。
- 没有自建跨设备云同步/冲突合并；通过第三方同步整个 `.obsidian` 时由该工具处理冲突。
- 逾期天数和下次日期以本地日历日 00:00 为口径，不按精确小时计算。

### 更新记录

- **1.2.0**：新增不依赖笔记文件的自定义复习主题。可在总览头部「新建主题」或命令面板创建，主题共享遗忘曲线、提醒、统计与热力图；支持提前复习、重命名、确认移除。数据 schema 升级为 2，自动兼容旧版仅笔记卡片数据。
- **1.1.3**：同步已上架状态的 README 到发布 tag，使社区目录详情页显示最新安装指引；无功能变更。
- **1.1.2**：将最低 Obsidian 版本提升为 `1.7.2`，与实现使用的 `Workspace.revealLeaf` API 的最低版本一致；包含 1.1.1 的英文 README 与 CSS 兼容性修正，作为社区目录提交版本。
- **1.1.1**：补充公开英文 README、优化社区目录搜索描述与分类标签；修复 `column-gap` 的 Obsidian 兼容性提示。
- **1.1.0**：功能区日历勾按钮改为打开「复习总览」，不再触发当前笔记打卡；总览改名并增强为当前到期卡片 + 按日期分组的未来复习安排；新增 `groupCardsByDueDate` 单元测试；完善公开版本元数据与 MIT 许可证。
- **1.0.0**：学习打卡、遗忘曲线排期、三档评分、每日到期提醒、稍后提醒、侧栏、统计与热力图、设置页。

### License

[MIT](LICENSE) © 2026 Hsisyphus
