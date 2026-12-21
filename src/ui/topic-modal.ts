import { App, Modal, Notice, setIcon } from "obsidian";
import { dateKey, dueDateFor, formatDays } from "../core/date";
import {
  MAX_TOPIC_TITLE_LENGTH,
  normalizeTopicTitle,
} from "../core/scheduler";
import type { TopicReviewCard } from "../core/types";
import type ReviewCardPlugin from "../main";

/**
 * 新建自定义复习主题，或重命名已有主题。
 * 主题不依赖任何笔记文件，但创建后享有一致的遗忘曲线排期与提醒。
 */
export class TopicModal extends Modal {
  private busy = false;
  private inputEl!: HTMLInputElement;
  private errorEl!: HTMLElement;
  private confirmButton!: HTMLButtonElement;

  constructor(
    app: App,
    private readonly plugin: ReviewCardPlugin,
    private readonly editing: TopicReviewCard | null = null,
  ) {
    super(app);
  }

  onOpen(): void {
    this.modalEl.addClass("review-card-modal", "review-card-topic-modal");
    this.contentEl.addClass("review-card-modal-content");
    this.render();
  }

  onClose(): void {
    this.contentEl.empty();
    this.contentEl.removeClass("review-card-modal-content");
  }

  private render(): void {
    this.contentEl.empty();
    const editing = this.editing !== null;
    this.titleEl.setText(editing ? "重命名复习主题" : "新建复习主题");

    const banner = this.contentEl.createDiv({ cls: "review-card-modal-note" });
    const iconEl = banner.createDiv({ cls: "review-card-modal-note-icon" });
    setIcon(iconEl, editing ? "pencil" : "lightbulb");
    const bannerText = banner.createDiv({ cls: "review-card-modal-note-text" });
    bannerText.createDiv({
      cls: "review-card-modal-note-name",
      text: editing ? this.editing?.title ?? "" : "自定义复习主题",
    });
    bannerText.createDiv({
      cls: "review-card-modal-note-path",
      text: editing ? "重命名不会改变复习进度或下次日期" : "不需要新建或关联任何笔记",
    });

    this.contentEl.createEl("p", {
      cls: "review-card-modal-description",
      text: editing
        ? "修改这个复习主题的显示名称。已有的学习记录、间隔和下次复习日期会完整保留。"
        : "为任意知识点创建一个复习主题，例如「TCP 拥塞控制」。添加后它会像笔记复习卡一样按遗忘曲线排期、到期提醒并参与统计。",
    });

    const field = this.contentEl.createDiv({ cls: "review-card-topic-field" });
    field.createEl("label", {
      cls: "review-card-topic-field-label",
      text: "主题名称",
      attr: { for: "review-card-topic-title-input" },
    });
    this.inputEl = field.createEl("input", {
      cls: "review-card-topic-input",
      attr: {
        id: "review-card-topic-title-input",
        type: "text",
        placeholder: "例如：TCP 拥塞控制",
        maxlength: String(MAX_TOPIC_TITLE_LENGTH),
        autocomplete: "off",
        spellcheck: "false",
      },
    });
    this.inputEl.value = this.editing?.title ?? "";
    this.inputEl.addEventListener("input", () => this.clearError());
    this.inputEl.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        void this.submit();
      }
    });
    this.errorEl = this.contentEl.createDiv({
      cls: "review-card-topic-error",
    });
    this.errorEl.setAttribute("role", "alert");

    if (editing) {
      this.contentEl.createDiv({
        cls: "review-card-topic-edit-note",
        text: "只修改名称；当前复习进度和统计记录不受影响。",
      });
    } else {
      const intervals = this.plugin.data.settings.intervals;
      const firstInterval = intervals[0] ?? 1;
      const now = Date.now();
      const previewBox = this.contentEl.createDiv({
        cls: "review-card-modal-preview",
      });
      const intervalCol = previewBox.createDiv({
        cls: "review-card-modal-preview-col",
      });
      intervalCol.createDiv({
        cls: "review-card-modal-preview-label",
        text: "首次间隔",
      });
      intervalCol.createDiv({
        cls: "review-card-modal-preview-value",
        text: formatDays(firstInterval),
      });
      const arrow = previewBox.createDiv({
        cls: "review-card-modal-preview-arrow",
        text: "→",
      });
      arrow.setAttribute("aria-hidden", "true");
      const dateCol = previewBox.createDiv({
        cls: "review-card-modal-preview-col",
      });
      dateCol.createDiv({
        cls: "review-card-modal-preview-label",
        text: "下次复习",
      });
      dateCol.createDiv({
        cls: "review-card-modal-preview-value",
        text: dateKey(dueDateFor(now, firstInterval)),
      });
      this.contentEl.createDiv({
        cls: "review-card-modal-hint",
        text: `添加即视为完成首次学习打卡。之后的复习序列：${intervals.map((days) => `${days} 天`).join(" → ")}。`,
      });
    }

    const footer = this.contentEl.createDiv({ cls: "review-card-modal-footer" });
    const cancelBtn = footer.createEl("button", {
      cls: "review-card-modal-button",
      text: "取消",
      attr: { type: "button" },
    });
    cancelBtn.addEventListener("click", () => this.close());
    this.confirmButton = footer.createEl("button", {
      cls: "review-card-modal-button mod-cta",
      text: editing ? "保存名称" : "添加到复习计划",
      attr: { type: "button" },
    });
    this.confirmButton.addEventListener("click", () => {
      void this.submit();
    });

    window.setTimeout(() => {
      if (!this.busy && this.inputEl.isConnected) {
        this.inputEl.focus();
        this.inputEl.select();
      }
    }, 50);
  }

  private clearError(): void {
    this.errorEl.textContent = "";
  }

  private showError(message: string): void {
    this.errorEl.textContent = message;
    this.inputEl.focus();
  }

  private async submit(): Promise<void> {
    if (this.busy) return;
    let title: string;
    try {
      title = normalizeTopicTitle(this.inputEl.value);
    } catch (error) {
      this.showError(
        error instanceof Error ? error.message : "请输入有效的主题名称。",
      );
      return;
    }

    this.clearError();
    this.busy = true;
    this.confirmButton.disabled = true;
    try {
      if (this.editing) {
        await this.plugin.renameTopic(this.editing.topicId, title);
      } else {
        await this.plugin.recordTopicStudy(title);
      }
      this.close();
    } catch (error) {
      console.error("ReviewCard: 保存复习主题失败", error);
      this.busy = false;
      this.confirmButton.disabled = false;
      this.showError(
        error instanceof Error && error.message
          ? error.message
          : "保存主题失败，请重试。",
      );
    }
  }
}

/** 删除自定义主题前的确认弹窗；只删除复习计划条目，不涉及任何笔记文件。 */
export class DeleteTopicModal extends Modal {
  private busy = false;

  constructor(
    app: App,
    private readonly plugin: ReviewCardPlugin,
    private readonly topic: TopicReviewCard,
  ) {
    super(app);
  }

  onOpen(): void {
    this.modalEl.addClass("review-card-modal", "review-card-topic-delete-modal");
    this.contentEl.addClass("review-card-modal-content");
    this.titleEl.setText("移除复习主题");

    const banner = this.contentEl.createDiv({ cls: "review-card-modal-note" });
    const iconEl = banner.createDiv({ cls: "review-card-modal-note-icon" });
    setIcon(iconEl, "trash-2");
    const text = banner.createDiv({ cls: "review-card-modal-note-text" });
    text.createDiv({
      cls: "review-card-modal-note-name",
      text: this.topic.title,
    });
    text.createDiv({
      cls: "review-card-modal-note-path",
      text: "自定义复习主题",
    });

    this.contentEl.createEl("p", {
      cls: "review-card-modal-description",
      text: `确定要从复习计划中移除「${this.topic.title}」吗？该主题的全部复习进度、间隔和打卡记录也会被删除，无法恢复。这不会删除任何笔记文件。`,
    });

    const footer = this.contentEl.createDiv({ cls: "review-card-modal-footer" });
    const cancelBtn = footer.createEl("button", {
      cls: "review-card-modal-button",
      text: "取消",
      attr: { type: "button" },
    });
    cancelBtn.addEventListener("click", () => this.close());
    const deleteBtn = footer.createEl("button", {
      cls: "review-card-modal-button mod-warning",
      text: "移除主题",
      attr: { type: "button" },
    });
    deleteBtn.addEventListener("click", () => {
      void this.submit(deleteBtn);
    });
    window.setTimeout(() => {
      if (!this.busy && cancelBtn.isConnected) cancelBtn.focus();
    }, 50);
  }

  onClose(): void {
    this.contentEl.empty();
    this.contentEl.removeClass("review-card-modal-content");
  }

  private async submit(button: HTMLButtonElement): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    button.disabled = true;
    try {
      await this.plugin.deleteTopic(this.topic.topicId);
      this.close();
    } catch (error) {
      console.error("ReviewCard: 删除复习主题失败", error);
      new Notice("移除复习主题失败，请重试。");
      this.busy = false;
      button.disabled = false;
    }
  }
}
