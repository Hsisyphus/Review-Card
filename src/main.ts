import {
  Notice,
  Plugin,
  TFile,
  TFolder,
  type Menu,
  type TAbstractFile,
} from "obsidian";
import { dateKey, formatDays, getOverdueDays } from "./core/date";
import { shouldSendReminder } from "./core/reminder";
import { createReviewCard, reviewCard } from "./core/scheduler";
import { getDueCards, getReviewStats } from "./core/stats";
import type {
  PluginData,
  PluginSettings,
  ReviewCard,
  ReviewRating,
} from "./core/types";
import { normalizePluginData } from "./data/normalize";
import { ReviewModal } from "./ui/review-modal";
import { REVIEW_VIEW_TYPE, ReviewCardView } from "./ui/review-view";
import { ReviewCardSettingTab } from "./ui/settings-tab";

const RATING_LABELS: Record<ReviewRating, string> = {
  remembered: "记得",
  fuzzy: "模糊",
  forgotten: "忘记",
};

/**
 * ReviewCard — 基于遗忘曲线的 Obsidian 笔记复习插件。
 *
 * 本类只负责 Obsidian 生命周期、数据读写、提醒与入口编排；
 * 排期、统计、日期计算都在 src/core 的纯函数中，可独立测试。
 */
export default class ReviewCardPlugin extends Plugin {
  data!: PluginData;
  private statusBarEl: HTMLElement | null = null;
  private reminderCheckRunning = false;
  private activeReminderNotice: Notice | null = null;

  async onload(): Promise<void> {
    this.data = normalizePluginData(await this.loadData());

    this.registerView(
      REVIEW_VIEW_TYPE,
      (leaf) => new ReviewCardView(leaf, this),
    );
    this.addSettingTab(new ReviewCardSettingTab(this.app, this));

    this.addRibbonIcon(
      "calendar-check",
      "ReviewCard：打开复习总览",
      () => {
        void this.activateView();
      },
    );

    this.statusBarEl = this.addStatusBarItem();
    this.statusBarEl.addClass("review-card-status");
    this.registerDomEvent(this.statusBarEl, "click", () => {
      void this.activateView();
    });

    this.addCommand({
      id: "check-in-current-note",
      name: "学习打卡 / 复习当前笔记",
      callback: () => {
        this.reviewActiveNote();
      },
    });
    this.addCommand({
      id: "open-review-panel",
      name: "打开复习总览",
      callback: () => {
        void this.activateView();
      },
    });
    this.addCommand({
      id: "check-due-reminders",
      name: "立即检查到期提醒",
      callback: () => {
        void this.checkReminders();
      },
    });

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        this.handleFileMenu(menu, file);
      }),
    );
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        void this.handleRename(file, oldPath);
      }),
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        if (file instanceof TFile && this.data.cards[file.path]) {
          this.refreshUI();
        }
      }),
    );

    this.app.workspace.onLayoutReady(() => {
      this.applySettingsToUi();
      this.refreshUI();
      void this.checkReminders();
    });

    // 每分钟刷新相对日期（例如“今天到期”→“已逾期 1 天”）并检查提醒时间。
    this.registerInterval(
      window.setInterval(() => {
        this.refreshUI();
        void this.checkReminders();
      }, 60_000),
    );
  }

  /** 只返回库里仍然存在的 Markdown 笔记对应的卡片，供提醒与统计使用。 */
  getLiveCards(): ReviewCard[] {
    return Object.values(this.data.cards).filter((card) => {
      const file = this.app.vault.getAbstractFileByPath(card.notePath);
      return file instanceof TFile && file.extension === "md";
    });
  }

  /** 保存设置补丁，同步更新状态栏/面板，并重新检查提醒。 */
  async updateSettings(patch: Partial<PluginSettings>): Promise<void> {
    this.data.settings = {
      ...this.data.settings,
      ...patch,
      intervals: patch.intervals
        ? [...patch.intervals]
        : this.data.settings.intervals,
    };
    await this.persist();
    this.applySettingsToUi();
    this.refreshUI();
    await this.checkReminders();
  }

  /** 当前活动笔记的统一入口：未建卡则首次打卡，已建卡则进入复习评分。 */
  reviewActiveNote(): void {
    const file = this.app.workspace.getActiveFile();
    if (!file || file.extension !== "md") {
      new Notice("请先打开一篇 Markdown 笔记，再进行学习打卡或复习。");
      return;
    }
    this.openReviewModal(file);
  }

  openReviewModal(file: TFile): void {
    if (file.extension !== "md") {
      new Notice("ReviewCard 只能为 Markdown 笔记打卡。");
      return;
    }
    new ReviewModal(this.app, this, file).open();
  }

  /** 首次学习打卡：建立卡片、按序列第一项排期、记录今日活动。 */
  async recordStudy(file: TFile): Promise<ReviewCard> {
    if (this.data.cards[file.path]) {
      throw new Error(`ReviewCard: 笔记已有复习卡 ${file.path}`);
    }
    const now = Date.now();
    const card = createReviewCard(
      file.path,
      now,
      this.data.settings.intervals,
    );
    this.data.cards = { ...this.data.cards, [file.path]: card };
    this.incrementActivity(now);
    await this.persist();
    this.refreshUI();
    new Notice(
      `学习打卡成功 · 下次复习 ${dateKey(card.nextReviewAt)}（${formatDays(card.lastIntervalDays)}后）`,
    );
    return card;
  }

  /** 复习打卡：按用户评分更新卡片，再持久化并刷新所有界面。 */
  async recordReview(file: TFile, rating: ReviewRating): Promise<ReviewCard> {
    const current = this.data.cards[file.path];
    if (!current) {
      throw new Error(`ReviewCard: 笔记还没有复习卡 ${file.path}`);
    }
    const now = Date.now();
    const next = reviewCard(
      current,
      rating,
      now,
      this.data.settings.intervals,
    );
    this.data.cards = { ...this.data.cards, [file.path]: next };
    this.incrementActivity(now);
    if (getDueCards(this.getLiveCards(), now).length === 0) {
      this.data.meta = { ...this.data.meta, snoozedUntil: null };
    }
    await this.persist();
    // 用户已经完成一次复习，收起旧的汇总提醒，避免提醒内容与列表不同步。
    this.dismissActiveReminder();
    this.refreshUI();
    new Notice(
      `已记录「${RATING_LABELS[rating]}」 · 下次复习 ${dateKey(next.nextReviewAt)}（${formatDays(next.lastIntervalDays)}后）`,
    );
    return next;
  }

  /**
   * 到期提醒检查：默认在每日提醒时间之后弹出一次应用内汇总 Notice。
   * 稍后提醒到期会优先补发；关闭开关或无到期卡片时静默。
   */
  async checkReminders(): Promise<void> {
    if (this.reminderCheckRunning) return;
    this.reminderCheckRunning = true;
    try {
      const now = Date.now();
      const due = getDueCards(this.getLiveCards(), now);
      if (due.length === 0) this.dismissActiveReminder();
      const shouldSend = shouldSendReminder({
        now,
        enabled: this.data.settings.reminderEnabled,
        dueCount: due.length,
        reminderTime: this.data.settings.reminderTime,
        meta: this.data.meta,
      });
      if (!shouldSend) return;

      this.data.meta = {
        ...this.data.meta,
        lastReminderDate: dateKey(now),
        snoozedUntil: null,
      };
      await this.persist();
      this.refreshUI();
      this.showDueReminder(due, now);
    } catch (error) {
      console.error("ReviewCard: 检查到期提醒失败", error);
    } finally {
      this.reminderCheckRunning = false;
    }
  }

  /** 把下次提醒推迟到设置的分钟数之后。 */
  async snoozeReminders(): Promise<void> {
    const minutes = this.data.settings.snoozeMinutes;
    this.data.meta = {
      ...this.data.meta,
      snoozedUntil: Date.now() + minutes * 60_000,
    };
    await this.persist();
    new Notice(`已设置稍后提醒：${minutes} 分钟后再提醒。`);
  }

  /** 在右侧边栏打开（或切回）复习总览：现在要复习的内容与未来安排。 */
  async activateView(): Promise<void> {
    const workspace = this.app.workspace;
    let leaf = workspace.getLeavesOfType(REVIEW_VIEW_TYPE)[0];
    if (!leaf) {
      const rightLeaf = workspace.getRightLeaf(false);
      if (!rightLeaf) {
        new Notice("无法打开右侧边栏，请检查当前工作区布局。");
        return;
      }
      await rightLeaf.setViewState({ type: REVIEW_VIEW_TYPE, active: true });
      leaf = rightLeaf;
    }
    await workspace.revealLeaf(leaf);
    if (leaf.view instanceof ReviewCardView) leaf.view.render();
  }

  applySettingsToUi(): void {
    this.updateStatusBar();
  }

  private refreshUI(): void {
    this.updateStatusBar();
    for (const leaf of this.app.workspace.getLeavesOfType(REVIEW_VIEW_TYPE)) {
      if (leaf.view instanceof ReviewCardView) leaf.view.render();
    }
  }

  private updateStatusBar(): void {
    if (!this.statusBarEl) return;
    const stats = getReviewStats(
      this.getLiveCards(),
      this.data.activity,
      Date.now(),
    );
    this.statusBarEl.setText(
      stats.dueCount > 0
        ? `ReviewCard · 待复习 ${stats.dueCount}`
        : "ReviewCard · 今日无待复习",
    );
    this.statusBarEl.setAttribute(
      "aria-label",
      stats.dueCount > 0
        ? `ReviewCard：${stats.dueCount} 篇待复习，点击打开列表`
        : "ReviewCard：当前没有到期笔记，点击打开列表",
    );
    this.statusBarEl.setAttribute("title", "点击打开 ReviewCard 复习总览");
    this.statusBarEl.classList.toggle(
      "review-card-status--due",
      stats.dueCount > 0,
    );
    this.statusBarEl.classList.toggle(
      "review-card-status--hidden",
      !this.data.settings.showStatusBar,
    );
  }

  private incrementActivity(now: number): void {
    const key = dateKey(now);
    this.data.activity = {
      ...this.data.activity,
      [key]: (this.data.activity[key] ?? 0) + 1,
    };
  }

  private async persist(): Promise<void> {
    try {
      await this.saveData(this.data);
    } catch (error) {
      console.error("ReviewCard: 保存数据失败", error);
      new Notice("ReviewCard 保存数据失败，请检查磁盘空间和文件夹权限。");
      throw error;
    }
  }

  private showDueReminder(due: ReviewCard[], now: number): void {
    const overdueCount = due.filter(
      (card) => getOverdueDays(card.nextReviewAt, now) > 0,
    ).length;
    const maxOverdue = due.reduce(
      (max, card) => Math.max(max, getOverdueDays(card.nextReviewAt, now)),
      0,
    );
    const summary =
      overdueCount > 0
        ? `${due.length} 篇笔记到期需要复习，其中 ${overdueCount} 篇已逾期（最久 ${maxOverdue} 天）。`
        : `今天有 ${due.length} 篇笔记到期，记得来复习打卡。`;

    const fragment = createFragment();
    const box = activeDocument.createDiv({ cls: "review-card-notice" });
    const message = activeDocument.createDiv({ cls: "review-card-notice-message" });
    message.textContent = `📚 ${summary}`;
    const actions = activeDocument.createDiv({ cls: "review-card-notice-actions" });

    let notice: Notice;
    const openBtn = activeDocument.createEl("button", {
      cls: "review-card-notice-primary",
      attr: { type: "button" },
    });
    openBtn.textContent = "打开复习总览";
    openBtn.addEventListener("click", () => {
      this.dismissActiveReminder();
      void this.activateView();
    });

    const snoozeBtn = activeDocument.createEl("button", {
      cls: "review-card-notice-secondary",
      attr: { type: "button" },
    });
    snoozeBtn.textContent = `稍后 ${this.data.settings.snoozeMinutes} 分钟`;
    snoozeBtn.addEventListener("click", () => {
      this.dismissActiveReminder();
      void this.snoozeReminders();
    });

    actions.append(openBtn, snoozeBtn);
    box.append(message, actions);
    fragment.append(box);
    this.activeReminderNotice?.hide();
    notice = new Notice(fragment, 20_000);
    this.activeReminderNotice = notice;
  }

  private dismissActiveReminder(): void {
    this.activeReminderNotice?.hide();
    this.activeReminderNotice = null;
  }

  private handleFileMenu(menu: Menu, file: TAbstractFile): void {
    if (!(file instanceof TFile) || file.extension !== "md") return;
    menu.addItem((item) => {
      const hasCard = Boolean(this.data.cards[file.path]);
      item
        .setTitle(hasCard ? "ReviewCard：复习这篇笔记" : "ReviewCard：学习完成打卡")
        .setIcon("calendar-check")
        .onClick(() => {
          this.openReviewModal(file);
        });
    });
  }

  private async handleRename(file: TAbstractFile, oldPath: string): Promise<void> {
    let nextCards: Record<string, ReviewCard> | null = null;
    if (file instanceof TFile) {
      const card = this.data.cards[oldPath];
      if (card && oldPath !== file.path) {
        nextCards = { ...this.data.cards };
        delete nextCards[oldPath];
        nextCards[file.path] = { ...card, notePath: file.path };
      }
    } else if (file instanceof TFolder) {
      const prefix = `${oldPath}/`;
      for (const [path, card] of Object.entries(this.data.cards)) {
        if (!path.startsWith(prefix)) continue;
        nextCards ??= { ...this.data.cards };
        const newPath = `${file.path}/${path.slice(prefix.length)}`;
        delete nextCards[path];
        nextCards[newPath] = { ...card, notePath: newPath };
      }
    }
    if (!nextCards) return;
    this.data.cards = nextCards;
    await this.persist();
    this.refreshUI();
  }
}
