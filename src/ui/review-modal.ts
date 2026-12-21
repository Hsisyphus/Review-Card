import { App, Modal, Notice, TFile, setIcon, type IconName } from "obsidian";
import {
  dateKey,
  formatDateTime,
  formatDays,
} from "../core/date";
import {
  clampIntervalIndex,
  createReviewCard,
  previewReview,
  RATING_VALUES,
} from "../core/scheduler";
import { describeDue } from "../core/stats";
import { getCardKey, type ReviewCard, type ReviewRating } from "../core/types";
import type ReviewCardPlugin from "../main";

interface RatingPresentation {
  label: string;
  hint: string;
  icon: IconName;
}

const RATING_PRESENTATION: Record<ReviewRating, RatingPresentation> = {
  remembered: {
    label: "记得",
    hint: "能独立、顺利地回忆出来",
    icon: "check",
  },
  fuzzy: {
    label: "模糊",
    hint: "有印象，但还不够牢固",
    icon: "circle-help",
  },
  forgotten: {
    label: "忘记",
    hint: "没有想起来，或记错了",
    icon: "rotate-ccw",
  },
};

/**
 * 学习打卡 / 复习评分弹窗。
 * 未建卡时展示首次打卡确认；已有卡片时展示三种评分及各自的排期预览。
 */
export class ReviewModal extends Modal {
  private busy = false;

  constructor(
    app: App,
    private readonly plugin: ReviewCardPlugin,
    private readonly target: TFile | ReviewCard,
  ) {
    super(app);
  }

  onOpen(): void {
    this.modalEl.addClass("review-card-modal");
    this.contentEl.addClass("review-card-modal-content");
    this.render();
  }

  onClose(): void {
    this.contentEl.empty();
    this.contentEl.removeClass("review-card-modal-content");
  }

  private render(): void {
    this.contentEl.empty();
    this.contentEl.removeClass("review-card-rating");
    const card =
      this.target instanceof TFile
        ? this.plugin.data.cards[this.target.path]
        : (this.plugin.data.cards[getCardKey(this.target)] ?? this.target);
    if (card) {
      this.renderReview(card);
    } else if (this.target instanceof TFile) {
      this.renderFirstStudy();
    } else {
      this.close();
    }
  }

  private renderTargetBanner(card: ReviewCard | null = null): void {
    let title: string;
    let subtitle: string;
    let icon: IconName;
    if (card && card.kind === "topic") {
      title = card.title;
      subtitle = "自定义复习主题";
      icon = "lightbulb";
    } else if (card) {
      const file = this.app.vault.getAbstractFileByPath(card.notePath);
      title =
        file instanceof TFile
          ? file.basename
          : (card.notePath.split("/").pop() ?? card.notePath);
      subtitle = card.notePath;
      icon = "file-text";
    } else if (this.target instanceof TFile) {
      title = this.target.basename;
      subtitle = this.target.path;
      icon = "file-text";
    } else {
      return;
    }

    const banner = this.contentEl.createDiv({ cls: "review-card-modal-note" });
    const iconEl = banner.createDiv({ cls: "review-card-modal-note-icon" });
    setIcon(iconEl, icon);
    const text = banner.createDiv({ cls: "review-card-modal-note-text" });
    text.createDiv({ cls: "review-card-modal-note-name", text: title });
    text.createDiv({ cls: "review-card-modal-note-path", text: subtitle });
  }

  private renderFirstStudy(): void {
    if (!(this.target instanceof TFile)) return;
    const file = this.target;
    const now = Date.now();
    const intervals = this.plugin.data.settings.intervals;
    const preview = createReviewCard(file.path, now, intervals);
    this.titleEl.setText("学习打卡");
    this.renderTargetBanner();

    this.contentEl.createEl("p", {
      cls: "review-card-modal-description",
      text: "完成这篇笔记的首次学习后，确认创建复习卡。ReviewCard 会记录本次学习时间，并按遗忘曲线安排第一次复习。",
    });

    const previewBox = this.contentEl.createDiv({ cls: "review-card-modal-preview" });
    const intervalCol = previewBox.createDiv({ cls: "review-card-modal-preview-col" });
    intervalCol.createDiv({ cls: "review-card-modal-preview-label", text: "首次间隔" });
    intervalCol.createDiv({
      cls: "review-card-modal-preview-value",
      text: formatDays(preview.lastIntervalDays),
    });
    const arrow = previewBox.createDiv({
      cls: "review-card-modal-preview-arrow",
      text: "→",
    });
    arrow.setAttribute("aria-hidden", "true");
    const dateCol = previewBox.createDiv({ cls: "review-card-modal-preview-col" });
    dateCol.createDiv({ cls: "review-card-modal-preview-label", text: "下次复习" });
    dateCol.createDiv({
      cls: "review-card-modal-preview-value",
      text: dateKey(preview.nextReviewAt),
    });

    this.contentEl.createDiv({
      cls: "review-card-modal-hint",
      text: `复习安排：${intervals.map((days) => `${days} 天`).join(" → ")}。到期后可在复习总览里评分。`,
    });

    const footer = this.contentEl.createDiv({ cls: "review-card-modal-footer" });
    const cancelBtn = footer.createEl("button", {
      cls: "review-card-modal-button",
      text: "取消",
      attr: { type: "button" },
    });
    cancelBtn.addEventListener("click", () => this.close());

    const confirmBtn = footer.createEl("button", {
      cls: "review-card-modal-button mod-cta",
      text: "确认学习打卡",
      attr: { type: "button" },
    });
    confirmBtn.addEventListener("click", () => {
      void this.submitInitial(confirmBtn);
    });
    // Modal.onOpen 返回后 Obsidian 还会调整一次焦点；延后一帧把焦点落到主按钮。
    window.setTimeout(() => {
      if (!this.busy && confirmBtn.isConnected) confirmBtn.focus();
    }, 50);
  }

  private renderReview(card: ReviewCard): void {
    const now = Date.now();
    const intervals = this.plugin.data.settings.intervals;
    const dueInfo = describeDue(card, now);
    this.titleEl.setText("复习打卡");
    this.modalEl.addClass("review-card-modal");
    this.contentEl.addClass("review-card-rating");
    this.renderTargetBanner(card);
    const isTopic = card.kind === "topic";

    this.contentEl.createEl("p", {
      cls: "review-card-modal-question",
      text: isTopic ? "这个主题，你回忆得怎么样？" : "这篇笔记，你回忆得怎么样？",
    });

    const summary = this.contentEl.createDiv({ cls: "review-card-modal-summary" });
    const statusBadge = summary.createSpan({ cls: "review-card-badge" });
    if (dueInfo.kind === "overdue") {
      statusBadge.addClass("review-card-badge--overdue");
    } else if (dueInfo.kind === "due") {
      statusBadge.addClass("review-card-badge--due");
    } else {
      statusBadge.addClass("review-card-badge--upcoming");
    }
    statusBadge.setText(dueInfo.text);
    summary.createSpan({
      text: `上次复习 ${formatDateTime(card.lastReviewedAt)}`,
    });
    summary.createSpan({ text: `当前间隔 ${formatDays(card.lastIntervalDays)}` });
    summary.createSpan({ text: `已打卡 ${card.reviewCount} 次` });

    if (dueInfo.kind === "upcoming") {
      this.contentEl.createDiv({
        cls: "review-card-modal-early",
        text: `提前复习：原定 ${dateKey(card.nextReviewAt)} 复习。本次评分后，会以今天为基准重新安排下次日期。`,
      });
    } else if (dueInfo.kind === "overdue") {
      this.contentEl.createDiv({
        cls: "review-card-modal-early",
        text: `${isTopic ? "这个主题" : "这篇笔记"}已逾期 ${dueInfo.days} 天，现在复习正合适。`,
      });
    }

    const list = this.contentEl.createDiv({ cls: "review-card-rating-list" });
    const buttons: HTMLButtonElement[] = [];
    const currentIndex = clampIntervalIndex(card.intervalIndex, intervals);

    for (const rating of RATING_VALUES) {
      const info = RATING_PRESENTATION[rating];
      const preview = previewReview(card, rating, now, intervals);
      let effect: string;
      if (rating === "remembered") {
        effect =
          currentIndex >= intervals.length - 1
            ? `保持最长间隔 ${formatDays(preview.intervalDays)}`
            : `推进为 ${formatDays(preview.intervalDays)} 间隔`;
      } else if (rating === "fuzzy") {
        effect = `保持 ${formatDays(preview.intervalDays)} 间隔`;
      } else {
        effect = `重置为最短间隔 ${formatDays(preview.intervalDays)}`;
      }

      const button = list.createEl("button", {
        cls: "review-card-rating-button",
        attr: { type: "button", "data-rating": rating },
      });
      button.dataset.rating = rating;
      const iconEl = button.createSpan({ cls: "review-card-rating-icon" });
      setIcon(iconEl, info.icon);
      const textEl = button.createSpan({ cls: "review-card-rating-text" });
      textEl.createSpan({ cls: "review-card-rating-label", text: info.label });
      textEl.createSpan({ cls: "review-card-rating-hint", text: info.hint });
      const effectEl = button.createSpan({ cls: "review-card-rating-effect" });
      effectEl.createSpan({ cls: "review-card-rating-effect-main", text: effect });
      effectEl.createSpan({
        cls: "review-card-rating-effect-date",
        text: `${dateKey(preview.next.nextReviewAt)} 再复习`,
      });
      button.addEventListener("click", () => {
        void this.submitRating(getCardKey(card), rating, buttons);
      });
      buttons.push(button);
    }

    const footer = this.contentEl.createDiv({ cls: "review-card-modal-footer" });
    const cancelBtn = footer.createEl("button", {
      cls: "review-card-modal-button",
      text: "稍后再复习",
      attr: { type: "button" },
    });
    cancelBtn.addEventListener("click", () => this.close());
    window.setTimeout(() => {
      if (!this.busy && buttons[0]?.isConnected) buttons[0].focus();
    }, 50);
  }

  private async submitInitial(button: HTMLButtonElement): Promise<void> {
    if (this.busy || !(this.target instanceof TFile)) return;
    this.busy = true;
    button.disabled = true;
    try {
      await this.plugin.recordStudy(this.target);
      this.close();
    } catch (error) {
      console.error("ReviewCard: 学习打卡失败", error);
      new Notice("学习打卡保存失败，请重试。");
      this.busy = false;
      button.disabled = false;
    }
  }

  private async submitRating(
    cardKey: string,
    rating: ReviewRating,
    buttons: HTMLButtonElement[],
  ): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    for (const button of buttons) button.disabled = true;
    try {
      await this.plugin.recordReview(cardKey, rating);
      this.close();
    } catch (error) {
      console.error("ReviewCard: 复习打卡失败", error);
      new Notice("复习记录保存失败，请重试。");
      this.busy = false;
      for (const button of buttons) button.disabled = false;
    }
  }
}
