import {
  ItemView,
  Notice,
  TFile,
  setIcon,
  type IconName,
  type WorkspaceLeaf,
} from "obsidian";
import { dateKey, formatDateTime, formatDays } from "../core/date";
import {
  buildHeatmap,
  describeDue,
  groupCardsByDueDate,
  getDueCards,
  getReviewStats,
  getUpcomingCards,
} from "../core/stats";
import type { HeatmapCell } from "../core/stats";
import type { ReviewCard, TopicReviewCard } from "../core/types";
import type ReviewCardPlugin from "../main";
import { ReviewModal } from "./review-modal";
import { DeleteTopicModal, TopicModal } from "./topic-modal";

export const REVIEW_VIEW_TYPE = "review-card-view";

const WEEKDAY_LABELS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function weekdayLabel(timestamp: number): string {
  return WEEKDAY_LABELS[new Date(timestamp).getDay()] ?? "";
}

/** ReviewCard 复习总览：统计、现在要复习的队列、按日期分组的未来安排与近 8 周打卡热力图。 */
export class ReviewCardView extends ItemView {
  constructor(leaf: WorkspaceLeaf, private readonly plugin: ReviewCardPlugin) {
    super(leaf);
  }

  getViewType(): string {
    return REVIEW_VIEW_TYPE;
  }

  getDisplayText(): string {
    return "ReviewCard 复习总览";
  }

  getIcon(): IconName {
    return "calendar-check";
  }

  async onOpen(): Promise<void> {
    this.render();
  }

  async onClose(): Promise<void> {
    this.contentEl.empty();
  }

  /** 重新读取插件数据并绘制整个面板；数据变化或每分钟刷新时调用。 */
  render(): void {
    const container = this.contentEl;
    container.empty();
    container.addClass("review-card-view");

    const now = Date.now();
    const liveCards = this.plugin.getLiveCards();
    const orphanCount = Object.keys(this.plugin.data.cards).length - liveCards.length;
    const stats = getReviewStats(liveCards, this.plugin.data.activity, now);
    const due = getDueCards(liveCards, now);
    const upcoming = getUpcomingCards(liveCards, now);

    this.renderHeader(container, stats.totalCards);
    this.renderStats(container, stats);

    const dueSection = this.createSection(container, "现在要复习", due.length);
    if (due.length === 0) {
      this.renderDueEmpty(container, stats.totalCards, upcoming[0]);
    } else {
      for (const card of due) this.renderDueCard(dueSection, card, now);
    }

    if (upcoming.length > 0) {
      const upcomingSection = this.createSection(
        container,
        "未来复习安排",
        upcoming.length,
      );
      for (const group of groupCardsByDueDate(upcoming)) {
        const first = group.cards[0];
        if (!first) continue;
        const groupEl = upcomingSection.createDiv({ cls: "review-card-upcoming-group" });
        const heading = groupEl.createDiv({ cls: "review-card-upcoming-heading" });
        heading.createSpan({
          cls: "review-card-upcoming-when",
          text: describeDue(first, now).text,
        });
        heading.createSpan({
          cls: "review-card-upcoming-date",
          text: `${group.dateKey} ${weekdayLabel(group.dueAt)}`,
        });
        heading.createSpan({
          cls: "review-card-upcoming-count",
          text: `${group.cards.length} 张`,
        });
        for (const card of group.cards) this.renderUpcomingCard(groupEl, card);
      }
    }

    this.renderHeatmap(container, now);
    if (orphanCount > 0) {
      container.createDiv({
        cls: "review-card-view-footer",
        text: `另有 ${orphanCount} 条已失效的复习记录未计入统计和提醒。`,
      });
    }
  }

  private renderHeader(container: HTMLElement, totalCards: number): void {
    const header = container.createDiv({ cls: "review-card-view-header" });
    const title = header.createDiv({ cls: "review-card-view-title-wrap" });
    title.createEl("h2", { cls: "review-card-view-title", text: "复习总览" });
    title.createDiv({
      cls: "review-card-view-subtitle",
      text:
        totalCards > 0
          ? `已学 ${totalCards} 项 · 现在与未来安排`
          : "现在与未来要复习的内容，都汇总在这里",
    });
    const headerActions = header.createDiv({ cls: "review-card-header-actions" });
    const addTopicBtn = headerActions.createEl("button", {
      cls: "review-card-new-topic-button",
      attr: {
        type: "button",
        "aria-label": "新建自定义复习主题",
        title: "新建不依赖笔记的复习主题",
      },
    });
    const addIcon = addTopicBtn.createSpan({ cls: "review-card-new-topic-icon" });
    setIcon(addIcon, "plus");
    addTopicBtn.createSpan({ text: "新建主题" });
    addTopicBtn.addEventListener("click", () => {
      new TopicModal(this.app, this.plugin).open();
    });
    const refreshBtn = headerActions.createEl("button", {
      cls: "clickable-icon review-card-icon-button",
      attr: { type: "button", "aria-label": "刷新复习总览", title: "刷新复习总览" },
    });
    setIcon(refreshBtn, "refresh-cw");
    refreshBtn.addEventListener("click", () => {
      this.render();
      void this.plugin.checkReminders();
    });
  }

  private renderStats(
    container: HTMLElement,
    stats: ReturnType<typeof getReviewStats>,
  ): void {
    const grid = container.createDiv({ cls: "review-card-stats" });
    this.createStat(grid, stats.dueCount, "待复习", "due");
    this.createStat(grid, stats.overdueCount, "已逾期", "overdue");
    this.createStat(grid, stats.streakDays, "连续打卡", "streak");
    this.createStat(grid, stats.reviewedToday, "今日打卡", "today");
  }

  private createStat(
    grid: HTMLElement,
    value: number,
    label: string,
    tone: string,
  ): void {
    const cell = grid.createDiv({ cls: `review-card-stat review-card-stat--${tone}` });
    cell.createDiv({ cls: "review-card-stat-value", text: String(value) });
    cell.createDiv({ cls: "review-card-stat-label", text: label });
  }

  private createSection(
    container: HTMLElement,
    title: string,
    count: number,
  ): HTMLElement {
    const header = container.createDiv({ cls: "review-card-section-header" });
    header.createSpan({ cls: "review-card-section-title", text: title });
    header.createSpan({ cls: "review-card-section-count", text: String(count) });
    return container.createDiv({ cls: "review-card-list" });
  }

  private renderDueEmpty(
    container: HTMLElement,
    totalCards: number,
    nextCard: ReviewCard | undefined,
  ): void {
    const empty = container.createDiv({ cls: "review-card-empty" });
    const icon = empty.createDiv({ cls: "review-card-empty-icon" });
    setIcon(icon, totalCards > 0 ? "check" : "book-open");
    if (totalCards === 0) {
      empty.createDiv({ cls: "review-card-empty-title", text: "还没有复习计划" });
      empty.createDiv({
        cls: "review-card-empty-desc",
        text: "打开 Markdown 笔记后，可在命令面板运行「ReviewCard：学习打卡 / 复习当前笔记」，或在文件列表右键创建；也可以点击右上角「新建主题」，添加不依赖笔记的自定义主题。",
      });
    } else if (nextCard) {
      empty.createDiv({ cls: "review-card-empty-title", text: "现在没有需要复习的内容" });
      empty.createDiv({
        cls: "review-card-empty-desc",
        text: `下一张将在 ${dateKey(nextCard.nextReviewAt)} 到期。已经学过的笔记可以随时提前复习。`,
      });
    } else {
      empty.createDiv({ cls: "review-card-empty-title", text: "当前没有待复习的内容" });
    }
  }

  private renderCardIdentity(
    container: HTMLElement,
    card: ReviewCard,
  ): void {
    if (card.kind === "topic") {
      container.createDiv({
        cls: "review-card-note-title review-card-topic-title",
        text: card.title,
      });
      container.createDiv({
        cls: "review-card-topic-kind",
        text: "自定义主题",
      });
      return;
    }
    const file = this.app.vault.getAbstractFileByPath(card.notePath);
    const title = file instanceof TFile ? file.basename : card.notePath.split("/").pop() ?? card.notePath;
    const titleBtn = container.createEl("button", {
      cls: "review-card-note-title",
      text: title,
      attr: { type: "button", title: "打开这篇笔记" },
    });
    titleBtn.addEventListener("click", () => {
      void this.openNote(card.notePath);
    });
    container.createDiv({ cls: "review-card-note-path", text: card.notePath });
  }

  private renderDueCard(parent: HTMLElement, card: ReviewCard, now: number): void {
    const dueInfo = describeDue(card, now);
    const item = parent.createDiv({
      cls: `review-card-item review-card-item--${dueInfo.kind}`,
    });
    const head = item.createDiv({ cls: "review-card-item-head" });
    const titleWrap = head.createDiv({ cls: "review-card-item-title-wrap" });
    this.renderCardIdentity(titleWrap, card);
    head.createSpan({
      cls: `review-card-badge review-card-badge--${dueInfo.kind}`,
      text: dueInfo.text,
    });

    const meta = item.createDiv({ cls: "review-card-meta" });
    meta.createSpan({ text: `上次复习 ${formatDateTime(card.lastReviewedAt)}` });
    meta.createSpan({ text: `当前间隔 ${formatDays(card.lastIntervalDays)}` });
    meta.createSpan({ text: `已打卡 ${card.reviewCount} 次` });
    if (card.lapseCount > 0) {
      meta.createSpan({ text: `忘记 ${card.lapseCount} 次` });
    }

    const actions = item.createDiv({ cls: "review-card-actions" });
    const reviewBtn = actions.createEl("button", {
      cls: "review-card-review-button mod-cta",
      text: "复习打卡",
      attr: { type: "button" },
    });
    reviewBtn.addEventListener("click", () => {
      new ReviewModal(this.app, this.plugin, card).open();
    });
    if (card.kind === "topic") {
      this.renderTopicManageActions(actions, card);
    } else {
      const openBtn = actions.createEl("button", {
        cls: "review-card-open-button",
        text: "打开笔记",
        attr: { type: "button" },
      });
      openBtn.addEventListener("click", () => {
        void this.openNote(card.notePath);
      });
    }
  }

  private renderUpcomingCard(parent: HTMLElement, card: ReviewCard): void {
    const item = parent.createDiv({
      cls: "review-card-item review-card-item--compact",
    });
    const head = item.createDiv({ cls: "review-card-item-head" });
    const titleWrap = head.createDiv({ cls: "review-card-item-title-wrap" });
    this.renderCardIdentity(titleWrap, card);

    const meta = item.createDiv({ cls: "review-card-meta" });
    meta.createSpan({ text: `间隔 ${formatDays(card.lastIntervalDays)}` });
    meta.createSpan({ text: `已打卡 ${card.reviewCount} 次` });
    const actions = item.createDiv({ cls: "review-card-actions" });
    const earlyBtn = actions.createEl("button", {
      cls: "review-card-open-button",
      text: "提前复习",
      attr: { type: "button", title: "提前复习会以今天为基准重新排期" },
    });
    earlyBtn.addEventListener("click", () => {
      new ReviewModal(this.app, this.plugin, card).open();
    });
    if (card.kind === "topic") {
      this.renderTopicManageActions(actions, card);
    }
  }

  private renderTopicManageActions(
    actions: HTMLElement,
    card: TopicReviewCard,
  ): void {
    const renameBtn = actions.createEl("button", {
      cls: "review-card-open-button",
      text: "重命名",
      attr: { type: "button", title: "只修改主题名称，不改变复习进度" },
    });
    renameBtn.addEventListener("click", () => {
      new TopicModal(this.app, this.plugin, card).open();
    });
    const deleteBtn = actions.createEl("button", {
      cls: "review-card-delete-button",
      text: "移除",
      attr: { type: "button", title: "从复习计划中移除这个自定义主题" },
    });
    deleteBtn.addEventListener("click", () => {
      new DeleteTopicModal(this.app, this.plugin, card).open();
    });
  }

  private renderHeatmap(container: HTMLElement, now: number): void {
    const section = container.createDiv({ cls: "review-card-heatmap-section" });
    const heading = section.createDiv({ cls: "review-card-heatmap-heading" });
    heading.createSpan({ text: "最近 8 周打卡" });
    const activity = this.plugin.data.activity;
    const total = Object.values(activity).reduce((sum, count) => sum + count, 0);
    heading.createSpan({ cls: "review-card-heatmap-total", text: `累计 ${total} 次` });

    const grid = section.createDiv({ cls: "review-card-heatmap" });
    const cells: HeatmapCell[] = buildHeatmap(activity, now, 56);
    for (const cell of cells) {
      const cellEl = grid.createDiv({ cls: "review-card-heatmap-cell" });
      cellEl.addClass(`review-card-heatmap-cell--level-${cell.level}`);
      if (cell.isToday) cellEl.addClass("is-today");
      cellEl.setAttribute("aria-label", cell.label);
      cellEl.setAttribute("title", cell.label);
    }

    const legend = section.createDiv({ cls: "review-card-heatmap-legend" });
    legend.createSpan({ text: "少" });
    for (let level = 0; level <= 4; level += 1) {
      const box = legend.createSpan({ cls: "review-card-heatmap-legend-cell" });
      box.addClass(`review-card-heatmap-cell--level-${level}`);
    }
    legend.createSpan({ text: "多" });
    legend.createSpan({
      cls: "review-card-heatmap-legend-note",
      text: "每天完成学习或复习打卡后计数",
    });
  }

  private async openNote(path: string): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) {
      new Notice("找不到这篇笔记，可能已被移动或删除。");
      this.render();
      return;
    }
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.openFile(file);
  }
}
