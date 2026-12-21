# AGENT.md — ReviewCard 仓库协作指南

> 面向后续接手本项目的 AI / 人类协作者。开始前先读本文件，再按需读 [README.md](README.md) 与 [SPEC.md](SPEC.md)。若用户当前指令与本文件冲突，以用户当前指令为准。

## 0. 项目现状

- **公开源码仓库**：<https://github.com/Hsisyphus/Review-Card>（默认分支 `main`）。本文件随源码版本管理。
- **Obsidian 插件**：显示名 `ReviewCard`，ID `review-card`，版本 `1.2.0`，简体中文界面。是面向桌面端与移动端设计的本地优先插件，运行时零第三方依赖、无网络请求。
- **许可证**：MIT（见 `LICENSE`），作者 `Hsisyphus`。
- **发布**：GitHub Release tag `1.2.0`（历史 `1.1.3`、`1.1.2`、`1.1.1`、`1.1.0`）附带 `main.js`、`manifest.json`、`styles.css`。Obsidian Community Directory 已发布上架：<https://community.obsidian.md/plugins/review-card>；分类为 Flashcards（主）、Review、Research；GitHub topics 已扩展至15个搜索词。当前版本以目录页面为准。发布新版本只需创建新的 GitHub Release（tag 必须等于 `manifest.json` 的 `version`）。

## 1. 本地插件：概念、开发与约束

### 1.1 三个位置不要混淆

| 位置 | 用途 | 约定 |
|---|---|---|
| 本仓库根（`AGENT.md` 所在目录） | 唯一源码真源 | 在这里改代码、测试、构建、提交 |
| Obsidian 库的 `<vault>/.obsidian/plugins/review-card/` | 本地安装副本，Obsidian 实际加载这里 | 不手改。构建后只把 `manifest.json`、`main.js`、`styles.css` 复制过去 |
| `<vault>/.obsidian/plugins/review-card/data.json`（首次打卡后生成） | 用户真实复习数据：时间、间隔、评分、每日活动等 | 永不提交、不重置、不拿真实笔记做破坏性测试 |

- 不要把仓库或 `AGENT.md` 放进 `C:\Program Files\Obsidian` 之类的**应用程序目录**；Obsidian 升级/重装会覆盖，且它不是插件源码。
- `.gitignore` 已忽略 `node_modules/`、`.obsidian/`、`data.json`、日志等；不要绕过。
- 公开仓库不包含真实学习数据、真实笔记、本机用户名/路径、Token 或 SSH 私钥。测试用临时笔记/截图不得泄露私人内容。

### 1.2 本地开发、构建、安装

```powershell
npm ci
npm test            # vitest run；基线 55 项测试全部通过
npm run typecheck   # tsc --noEmit
npm run lint        # 官方 eslint-plugin-obsidianmd 推荐规则（0 error；1 条 minAppVersion<1.13 的 declarative settings 建议）
npm run build       # typecheck + esbuild 生产构建，生成根目录 main.js
npm run dev         # 监听 src/ 重新构建（只改本仓库 main.js，不自动部署）
```

把产物同步到本地 Obsidian 库（PowerShell 示例，`<vault>` 换成本机库路径）：

```powershell
$dest = '<vault>\.obsidian\plugins\review-card'
Copy-Item .\main.js,.\manifest.json,.\styles.css -Destination $dest -Force
```

然后在 Obsidian 命令面板运行「重新加载 Obsidian」或重启。Obsidian 只从安装目录加载，不会读取仓库的 `src/`；只复制 `main.js` 是不够的，清单或样式有变化也要一起复制。

- `main.js` 是 esbuild 生成物，**不要手改**；改 `src/` 或 `styles.css` 后重新构建。
- 实机 UI 验收如需临时笔记或模拟到期日期：只用临时测试数据，结束后删除临时笔记、测试用 `data.json` 与临时 `workspace.json` 引用，并恢复测试前布局。不要污染用户真实数据。
- 发布前必须跑测试/类型检查/生产构建并同步 `main.js`；测试使用固定 `now` 注入，不能依赖系统时钟或时区（用本地构造的日期）。

### 1.3 模块架构

```text
src/core/     纯 TypeScript 核心，不导入 obsidian、不碰 DOM、不直接读系统时钟
  types.ts       ReviewCard（笔记卡/主题卡）/ getCardKey / PluginSettings / PluginData 等类型
  date.ts        本地日期、日历差、到期本地零点 dueDateFor、提醒时刻
  settings.ts    默认值、间隔输入解析/校验、格式化
  scheduler.ts   createReviewCard / createTopicReviewCard / normalizeTopicTitle / reviewCard / previewReview / clampIntervalIndex
  reminder.ts    shouldSendReminder：每日一次、稍后提醒、到期判定
  stats.ts       到期/未来分组、按到期日 groupCardsByDueDate、逾期描述、连续打卡、热力图、统计
src/data/normalize.ts   loadData 未知数据规整、容错、补默认值
src/ui/
  review-modal.ts  首次学习确认 / 笔记与自定义主题共用的评分弹窗
  review-view.ts   右侧「复习总览」ItemView：统计 + 现在要复习 + 按日期分组的未来安排 + 热力图 + 新建主题入口
  topic-modal.ts   新建/重命名自定义主题、移除确认弹窗
  settings-tab.ts  中文设置页
src/main.ts   Plugin 生命周期、功能区图标、命令、文件右键入口、持久化、提醒编排
```

核心规则（改逻辑前先看 `src/core/scheduler.ts`、`src/core/stats.ts` 与对应测试）：

- 间隔默认 `[1, 3, 7, 14, 30, 60]` 天；首次学习用第 1 档；`nextReviewAt` 为「评分/学习当天本地日期 + 间隔天数」的**本地零点**，时间戳用毫秒。`reviewCount` 含首次学习。
- **记得**：`intervalIndex = min(i+1, 最后一项)`，到最长档保持；**模糊**：保持 `i`；**忘记**：重置为 `0` 并 `lapseCount+1`。每次评分更新 `lastReviewedAt`/`lastRating`/`lastIntervalDays`。
- 数据只经 Obsidian `Plugin.saveData()` 写到插件 `data.json`；不写笔记正文、不改 frontmatter。`meta` 保存每日提醒去重与稍后时间；`activity[YYYY-MM-DD]` 保存每日打卡次数。schema v2 中每张卡用 `kind` 区分：`note` 卡含 `notePath`；`topic` 卡含 `topicId`、`title`，数据键为 `topic:<id>`。旧数据没有 `kind` 时一律迁移为 `note` 卡；`getLiveCards()` 对主题始终计入，对笔记仍要求 `.md` 文件存在。新功能不要退回只允许笔记路径或要求主题对应真实文件。
- 提醒：`onLayoutReady` 检查一次 + 每分钟轮询；默认 `reminderTime = "08:00"`，同一天自动提醒一次，稍后到期可当日补发；Notice 为应用内提醒（无系统原生通知）。待复习包括库内仍存在的 `.md` 笔记卡与全部自定义主题卡。
- **自定义主题（v1.2.0 起）**：总览头部「＋ 新建主题」与命令 `create-review-topic`（「新建自定义复习主题」）打开 `TopicModal`；`recordTopicStudy()` 立即按首次学习创建卡片、递增今日活动并排期。主题可提前复习、重命名（只改 `title`，保留 id/排期/统计）、经确认移除（只删复习卡，不动笔记文件）。主题卡使用独立 `TopicReviewCard`，不要为了复用笔记逻辑伪造 `notePath` 或创建笔记文件。
- **功能区入口（v1.1.0 起）**：最左侧功能区日历勾按钮 `addRibbonIcon("calendar-check", "ReviewCard：打开复习总览", …)` 只调用 `activateView()` 打开右侧「复习总览」，**不是** `reviewActiveNote()`，不会给当前笔记打卡。打卡/复习只走命令 `check-in-current-note`、Markdown 文件右键菜单和总览内的「复习打卡 / 提前复习」按钮。视图为 `现在要复习`（到期/逾期）+ `未来复习安排`（按本地日期分组，每组带相对天数、`YYYY-MM-DD 周X`、张数）。不要退回「点击功能区直接打卡」。
- 修改核心/数据行为必须补 `tests/` 单测并保持纯函数（时间以 `now` 参数注入）。改动 UI/CSS 后仍要跑 `npm test`、`npm run typecheck`、`npm run build`。
- 样式全部用 `.review-card-*` 前缀；使用 Obsidian 主题变量并兼容 Blue Topaz。Blue Topaz 会把 `--background-modifier-border` 调得接近背景，所以本插件用 `--rc-border` / `--rc-tint` / `--rc-subtle`（`color-mix`）保证容器/按钮在浅/深色可见，勿回退。不使用 `innerHTML` 构建含外部文本的 DOM；不引入运行时第三方库或 Node/Electron API。
- 用户文档、规格、版本变化时同步更新 `README.md`、`SPEC.md`；版本号在 `manifest.json`、`package.json`、`versions.json` 保持一致。`manifest.json` 的 `name` 使用 Basic Latin（`ReviewCard`）；`description` 简短、英文、以句点结尾、≤250 字符；`id` 全小写且含 `obsidian` 会被拒绝。
- Obsidian 社区目录的开发者政策：无混淆代码、无动态/静态广告、无客户端遥测、不自安装更新；如有网络、库外文件访问、付费等必须在 README 清楚披露并更新 manifest。当前插件无网络、无遥测、完全免费、仅访问库内插件数据，README 已包含隐私声明。

## 2. 仓库大体结构

```text
Review-Card/                        # 仓库根（ReviewCard 项目）
├─ AGENT.md                      # 本文件：给协作者/代理的指南
├─ README.md                     # 英文概览 + 中文说明；含安装、使用、隐私、测试
├─ SPEC.md                       # 按需求模板逐项填写的规格与验收对照
├─ LICENSE                       # MIT（GitHub 需识别为 MIT）
├─ manifest.json                 # id=review-card, name=ReviewCard, version=1.2.0, isDesktopOnly=false
├─ main.js                       # src/ 经 esbuild 生成（提交；勿手改；安装需要）
├─ styles.css                    # 手写源文件，也是安装产物
├─ versions.json                 # 插件版本 → 最低 Obsidian 版本映射
├─ package.json / package-lock.json
├─ tsconfig.json
├─ esbuild.config.mjs            # src/main.ts → main.js
├─ .gitignore                    # node_modules/coverage/logs/.obsidian/data.json
├─ docs/screenshots/             # 用临时验收数据截取的界面图（README 引用）
│   overview-now.webp / overview-future.webp
├─ dist/                         # 版本化交付归档（可重新生成）
│   review-card-1.2.0-install.zip（3 个安装文件）
│   review-card-1.2.0-source.zip（源码+测试+文档）
├─ src/                          # 见 1.3
└─ tests/                        # vitest 纯逻辑测试，5 文件 55 项
    scheduler(15), settings(17), reminder(5), stats(11), normalize(7)
```

- `node_modules/` 仅本地安装依赖，不提交。
- `main.js` 与 `styles.css` 在根目录是有意保留的安装产物（Release 的 GitHub 自动源码 zip 也会包含它们，但 Obsidian 实际下载的是 Release 附件里的三个文件，不是源码 zip）。`dist/*.zip` 是手动生成的交付归档，改版后要重建，不要拿旧 zip 当新版。
- `docs/screenshots/` 只含验收时的合成测试笔记截图，不含真实用户笔记；不要加入真实用户数据或带个人内容的截图。
- 历史：1.0.0 为初版；1.1.0 功能区按钮改打开复习总览并新增未来按日分组；1.1.1 修正 Obsidian 自动审查的 README 英文与 CSS 兼容性提示；1.1.2 将最低 Obsidian 版本提升至 1.7.2 以匹配 revealLeaf API；1.1.3 将已上架说明同步到发布 tag；1.2.0 新增自定义复习主题（独立主题卡、创建/评分/重命名/确认移除，数据 schema v2）。Git 历史与 Release 保留版本。

## 3. 远程仓库、发布与 Obsidian 社区目录

当前远程：`origin` → <https://github.com/Hsisyphus/Review-Card>（public，默认分支 `main`）。已推送提交与 tag `1.1.0`、`1.1.1`、`1.1.2`、`1.1.3`、`1.2.0`。

### 3.1 后续更新流程

1. 修改代码/文档，确保不提交 `.obsidian/`、`data.json`、`node_modules/`、真实笔记、日志、环境变量或凭据。
2. 跑 `npm test`、`npm run typecheck`、`npm run build`；确认 `main.js` 已更新。
3. 若要发版：同步提升 `manifest.json`、`package.json`（lock 同步）、`versions.json`，更新 README 的更新记录/截图中过期描述；用语义化版本 `x.y.z`。
4. 提交并推送 `main`；创建 GitHub Release，**tag 必须精确等于 manifest 的 `version`（例如 `1.2.0`，不要加 `v` 前缀）**，Release 附件必须是新构建的 `main.js`、`manifest.json`、`styles.css`（styles 可选但本插件需要）：
   - 可以用 GitHub REST API：`POST /repos/Hsisyphus/Review-Card/releases` → 上传附件到 `uploads.github.com/repos/.../releases/{id}/assets?name=...`；或 GitHub 网页手动上传。附件要是根目录构建文件，不是 extra zip。
   - tag 与 manifest version 相同；Release 是公开的（不要 draft）。历史 tag 属于已发布版本，不要移动/覆盖。若 Release 已发布后需修，发新版本。
5. Obsidian 社区目录（2026 年现行流程）：访问 <https://community.obsidian.md>，用 **Obsidian 账号**登录 → 在 Profile/设置里 Connect GitHub 账号（Hsisyphus）→ **Plugins → New plugin**，填仓库 URL `https://github.com/Hsisyphus/Review-Card` 并同意 Developer policies → Submit。提交后自动审核 manifest、Release 附件、源码、构建可复现性。**不是**旧式给 `obsidianmd/obsidian-releases` 提 PR 的流程。提交/审核/发布页面操作需用户账号；AI 不要声称已获批准，只有目录显示 Published 才算正式上架。上架后，新版本只需发布新的 GitHub Release，目录会扫描更新。
6. 发布前检查（Obsidian 自动审阅关注）：README 与 LICENSE 在根目录；manifest 的 `id/name/version/description/author/minAppVersion/isDesktopOnly` 合法；tag 与 version 一致且有 `main.js`、`manifest.json`、`styles.css` 附件；运行时代码与仓库源码及构建脚本匹配（`npm run build` 可复现 `main.js`）；无遥测、无网络、无混淆、无动态代码、无未披露库外访问；不要设置 `fundingUrl`（未接受赞助）；README 首屏和功能截图保持真实准确。
7. 凭据只在本机认证流程中使用，绝不写进仓库/README/命令日志；提交身份用 GitHub noreply 地址，避免暴露私人邮箱。仓库为 public 后不要 force-push 重写已发布历史。

### 3.2 社区目录当前选择

- 插件显示名：`ReviewCard`（manifest 必须 Basic Latin，不能用中文显示名）；界面仍为简体中文。
- 英文简介：`Schedule spaced-repetition reviews for notes and custom topics with due-date reminders.`
- 类型：免费、无付款、无账号、无网络。静态展示的截图来自验证临时数据。
- 状态以 <https://community.obsidian.md/plugins/review-card> 为准。当前已公开；自动审查中仍可能显示警告（README 英文比例、设置声明式 API 建议），警告不阻止上架，发布新版本后目录会重新扫描。

> 本文件按约定命名为 `AGENT.md`（单数）。如接入只识别 `AGENTS.md`（复数）的工具，可由维护者统一改名或提供入口。
