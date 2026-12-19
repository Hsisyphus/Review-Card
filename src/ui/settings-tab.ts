import { App, PluginSettingTab, Setting, TFile } from "obsidian";
import { isValidReminderTime } from "../core/date";
import {
  DEFAULT_INTERVALS,
  formatIntervals,
  parseIntervalInput,
} from "../core/settings";
import type ReviewCardPlugin from "../main";

/** 中文设置页：间隔序列、每日提醒、稍后提醒、状态栏与数据说明。 */
export class ReviewCardSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: ReviewCardPlugin,
  ) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    const settings = this.plugin.data.settings;
    containerEl.empty();
    containerEl.addClass("review-card-settings");

    containerEl.createEl("p", {
      cls: "review-card-settings-intro",
      text: "学习后打卡，按遗忘曲线自动安排下次复习；到期时在应用内提醒你。",
    });

    // ── 遗忘曲线 ───────────────────────────────────────────────
    new Setting(containerEl).setName("遗忘曲线").setHeading();
    const intervalsSetting = new Setting(containerEl)
      .setName("复习间隔序列（天）")
      .setDesc(
        "用逗号、顿号或空格分隔，必须为严格递增的正整数。默认 1, 3, 7, 14, 30, 60。",
      );
    const previewEl = containerEl.createDiv({
      cls: "review-card-interval-preview",
    });
    const feedbackEl = containerEl.createDiv({
      cls: "review-card-setting-feedback",
    });
    const renderPreview = (intervals: readonly number[]): void => {
      previewEl.setText(`当前排期：${formatIntervals(intervals)}`);
    };
    renderPreview(settings.intervals);
    feedbackEl.setText("修改间隔后，新评分会使用新序列；已排定的下次复习日期不变。");

    intervalsSetting.addText((text) => {
      text.inputEl.addClass("review-card-interval-input");
      text.inputEl.spellcheck = false;
      text.setPlaceholder("1, 3, 7, 14, 30, 60");
      text.setValue(settings.intervals.join(", "));
      text.onChange(async (value) => {
        const parsed = parseIntervalInput(value);
        if (!parsed.ok) {
          feedbackEl.removeClass("is-ok");
          feedbackEl.addClass("is-error");
          feedbackEl.setText(parsed.error);
          return;
        }
        feedbackEl.removeClass("is-error");
        feedbackEl.addClass("is-ok");
        feedbackEl.setText("已保存，将从下一次评分开始按新序列排期。");
        renderPreview(parsed.intervals);
        await this.plugin.updateSettings({ intervals: parsed.intervals });
      });
    });
    intervalsSetting.addButton((button) => {
      button
        .setButtonText("恢复默认")
        .setTooltip("恢复为 1, 3, 7, 14, 30, 60")
        .onClick(async () => {
          await this.plugin.updateSettings({ intervals: [...DEFAULT_INTERVALS] });
          this.display();
        });
    });

    // ── 提醒 ───────────────────────────────────────────────────
    new Setting(containerEl).setName("到期提醒").setHeading();
    new Setting(containerEl)
      .setName("启用到期提醒")
      .setDesc(
        "启动后检查到期卡片，并在每天到达提醒时间后弹出一次应用内汇总提醒。后台每分钟检查。",
      )
      .addToggle((toggle) => {
        toggle.setValue(settings.reminderEnabled).onChange(async (value) => {
          await this.plugin.updateSettings({ reminderEnabled: value });
        });
      });

    new Setting(containerEl)
      .setName("每日提醒时间")
      .setDesc("本地时间，24 小时制。关闭 Obsidian 期间错过的提醒会在下次启动后补发。")
      .addText((text) => {
        text.inputEl.type = "time";
        text.setValue(settings.reminderTime);
        text.onChange(async (value) => {
          if (!isValidReminderTime(value)) return;
          await this.plugin.updateSettings({ reminderTime: value });
        });
      });

    const snoozeSetting = new Setting(containerEl)
      .setName("稍后提醒时长")
      .setDesc(
        `当前 ${settings.snoozeMinutes} 分钟。到期提醒中点击“稍后提醒”后，经过这段时间再次弹出。`,
      );
    snoozeSetting.addSlider((slider) => {
      slider
        .setLimits(5, 240, 5)
        .setValue(settings.snoozeMinutes)
        .onChange(async (value) => {
          await this.plugin.updateSettings({ snoozeMinutes: value });
          snoozeSetting.setDesc(
            `当前 ${value} 分钟。到期提醒中点击“稍后提醒”后，经过这段时间再次弹出。`,
          );
        });
    });

    // ── 界面入口 ───────────────────────────────────────────────
    new Setting(containerEl).setName("界面与入口").setHeading();
    new Setting(containerEl)
      .setName("在状态栏显示待复习数量")
      .setDesc("点击状态栏的待复习数量可直接打开复习总览。")
      .addToggle((toggle) => {
        toggle.setValue(settings.showStatusBar).onChange(async (value) => {
          await this.plugin.updateSettings({ showStatusBar: value });
        });
      });

    new Setting(containerEl)
      .setName("复习总览")
      .setDesc("在右侧边栏查看现在要复习、逾期、未来安排、统计与近 8 周打卡热力图。")
      .addButton((button) => {
        button.setButtonText("打开总览").onClick(() => {
          void this.plugin.activateView();
        });
      });

    new Setting(containerEl)
      .setName("立即检查提醒")
      .setDesc("按当前提醒规则检查一次（同一天已提醒过则不会重复弹出）。")
      .addButton((button) => {
        button.setButtonText("立即检查").onClick(() => {
          void this.plugin.checkReminders();
        });
      });

    // ── 数据 ───────────────────────────────────────────────────
    new Setting(containerEl).setName("数据与存储").setHeading();
    const paths = Object.keys(this.plugin.data.cards);
    const liveCount = paths.filter(
      (path) => this.app.vault.getAbstractFileByPath(path) instanceof TFile,
    ).length;
    containerEl.createEl("p", {
      cls: "review-card-settings-data",
      text: `共 ${paths.length} 条复习记录（${liveCount} 篇笔记仍存在）。数据保存在本库的 ${this.app.vault.configDir}/plugins/review-card/data.json：包含卡片时间、间隔、评分与每日打卡次数，不写入笔记正文或 frontmatter。Obsidian 重启后数据仍在；若同步工具同步 ${this.app.vault.configDir} 配置目录，记录即可跨设备使用。`,
    });
    containerEl.createEl("p", {
      cls: "review-card-settings-version",
      text: `ReviewCard · v${this.plugin.manifest.version}`,
    });
  }
}
