/** 一次复习后，用户对回忆质量的评价。 */
export type ReviewRating = "remembered" | "fuzzy" | "forgotten";

/** 首次学习打卡没有评分，用 learned 与后续复习区分。 */
export type CardLastRating = ReviewRating | "learned";

/**
 * 一张复习卡。所有时间戳均为毫秒（Unix epoch），
 * nextReviewAt 指向“下次应复习日期”的本地零点。
 */
export interface ReviewCard {
  notePath: string;
  firstLearnedAt: number;
  lastReviewedAt: number;
  nextReviewAt: number;
  /** 当前间隔在 settings.intervals 中的下标，从 0 开始。 */
  intervalIndex: number;
  /** 打卡总次数，包含首次学习打卡。 */
  reviewCount: number;
  /** 选择“忘记”的累计次数。 */
  lapseCount: number;
  /** 最近一次评分；首次学习后为 learned。 */
  lastRating: CardLastRating;
  /** 当前采用的间隔天数（复习后写入，方便展示与审计）。 */
  lastIntervalDays: number;
}

export interface PluginSettings {
  /** 复习间隔序列，单位为天。 */
  intervals: number[];
  reminderEnabled: boolean;
  /** 每日提醒时间，本地时间 HH:mm。 */
  reminderTime: string;
  /** 点击“稍后提醒”后延迟的分钟数。 */
  snoozeMinutes: number;
  /** 是否在状态栏显示待复习数量。 */
  showStatusBar: boolean;
}

export interface ReminderMeta {
  /** 最近一次弹出汇总提醒的本地日期（YYYY-MM-DD）。 */
  lastReminderDate: string | null;
  /** 稍后提醒到期的时间戳；null 表示没有待处理的稍后提醒。 */
  snoozedUntil: number | null;
}

export interface PluginData {
  schemaVersion: number;
  settings: PluginSettings;
  /** 键为库内相对路径，例如 “004计算机网络/错题/1网络体系结构.md”。 */
  cards: Record<string, ReviewCard>;
  meta: ReminderMeta;
  /** 每个本地日期（YYYY-MM-DD）的打卡次数，用于连续打卡与热力图。 */
  activity: Record<string, number>;
}
