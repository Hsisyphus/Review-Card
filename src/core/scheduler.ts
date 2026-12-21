import { dueDateFor } from "./date";
import { isValidIntervalSequence } from "./settings";
import type {
  CardLastRating,
  NoteReviewCard,
  ReviewCard,
  ReviewRating,
  TopicReviewCard,
} from "./types";

export const RATING_VALUES: readonly ReviewRating[] = [
  "remembered",
  "fuzzy",
  "forgotten",
];
export const MAX_TOPIC_TITLE_LENGTH = 120;

function assertIntervals(intervals: readonly number[]): void {
  if (!isValidIntervalSequence([...intervals])) {
    throw new Error("间隔序列必须是非空、严格递增的正整数数组。");
  }
}

function assertFiniteNow(now: number): void {
  if (!Number.isFinite(now)) {
    throw new Error("当前时间必须是有效的时间戳。");
  }
}

/** 把任意下标收敛到现有间隔序列的合法范围。 */
export function clampIntervalIndex(index: number, intervals: readonly number[]): number {
  if (intervals.length === 0) return 0;
  if (!Number.isFinite(index)) return 0;
  const integer = Math.trunc(index);
  return Math.min(Math.max(integer, 0), intervals.length - 1);
}

/**
 * 首次学习打卡：建立复习卡，首次间隔取序列第 1 项（默认 1 天）。
 * 纯函数：不修改入参，也不读取系统时间。
 */
export function createReviewCard(
  notePath: string,
  now: number,
  intervals: readonly number[],
): NoteReviewCard {
  assertFiniteNow(now);
  assertIntervals(intervals);
  if (notePath.length === 0) {
    throw new Error("笔记路径不能为空。");
  }
  const firstInterval = intervals[0];
  if (firstInterval === undefined) {
    throw new Error("间隔序列不能为空。");
  }
  return {
    kind: "note",
    notePath,
    firstLearnedAt: now,
    lastReviewedAt: now,
    nextReviewAt: dueDateFor(now, firstInterval),
    intervalIndex: 0,
    reviewCount: 1,
    lapseCount: 0,
    lastRating: "learned",
    lastIntervalDays: firstInterval,
  };
}

/**
 * 规范化自定义主题名称：去掉首尾空白、把连续空白压成单个空格，
 * 并拒绝空标题或超过 120 个字符的标题。
 */
export function normalizeTopicTitle(title: string): string {
  const normalized = title.trim().replace(/\s+/gu, " ");
  if (normalized.length === 0) {
    throw new Error("主题名称不能为空。");
  }
  if (normalized.length > MAX_TOPIC_TITLE_LENGTH) {
    throw new Error(`主题名称不能超过 ${MAX_TOPIC_TITLE_LENGTH} 个字符。`);
  }
  return normalized;
}

/**
 * 首次学习一个自定义主题：建立不依赖笔记文件的复习卡，
 * 与笔记卡共用第一次间隔与之后的全部评分规则。
 */
export function createTopicReviewCard(
  topicId: string,
  title: string,
  now: number,
  intervals: readonly number[],
): TopicReviewCard {
  assertFiniteNow(now);
  assertIntervals(intervals);
  if (topicId.trim().length === 0) {
    throw new Error("主题标识不能为空。");
  }
  const normalizedTitle = normalizeTopicTitle(title);
  const firstInterval = intervals[0];
  if (firstInterval === undefined) {
    throw new Error("间隔序列不能为空。");
  }
  return {
    kind: "topic",
    topicId,
    title: normalizedTitle,
    firstLearnedAt: now,
    lastReviewedAt: now,
    nextReviewAt: dueDateFor(now, firstInterval),
    intervalIndex: 0,
    reviewCount: 1,
    lapseCount: 0,
    lastRating: "learned",
    lastIntervalDays: firstInterval,
  };
}

/**
 * 复习打卡并返回一张新卡：
 * - remembered（记得）：推进到下一间隔；已在最后一项则保持最长间隔；
 * - fuzzy（模糊）：保持当前间隔档位，按当前间隔重新排期；
 * - forgotten（忘记）：回到第一间隔，忘记次数 +1。
 */
export function reviewCard<T extends ReviewCard>(
  card: T,
  rating: ReviewRating,
  now: number,
  intervals: readonly number[],
): T {
  assertFiniteNow(now);
  assertIntervals(intervals);
  if (!RATING_VALUES.includes(rating)) {
    throw new Error(`未知的评分：${String(rating)}`);
  }

  const currentIndex = clampIntervalIndex(card.intervalIndex, intervals);
  let nextIndex: number;
  switch (rating) {
    case "remembered":
      nextIndex = Math.min(currentIndex + 1, intervals.length - 1);
      break;
    case "fuzzy":
      nextIndex = currentIndex;
      break;
    case "forgotten":
      nextIndex = 0;
      break;
  }
  const nextIntervalDays = intervals[nextIndex];
  if (nextIntervalDays === undefined) {
    throw new Error("无法确定下一个复习间隔。");
  }
  const lastRating: CardLastRating = rating;
  return {
    ...card,
    lastReviewedAt: now,
    nextReviewAt: dueDateFor(now, nextIntervalDays),
    intervalIndex: nextIndex,
    reviewCount: card.reviewCount + 1,
    lapseCount: card.lapseCount + (rating === "forgotten" ? 1 : 0),
    lastRating,
    lastIntervalDays: nextIntervalDays,
  };
}

/** 预览某个评分会产生的下一间隔与到期时间，不产生副作用。 */
export function previewReview<T extends ReviewCard>(
  card: T,
  rating: ReviewRating,
  now: number,
  intervals: readonly number[],
): { next: T; intervalDays: number } {
  const next = reviewCard(card, rating, now, intervals);
  return { next, intervalDays: next.lastIntervalDays };
}
