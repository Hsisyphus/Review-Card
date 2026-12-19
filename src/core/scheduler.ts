import { dueDateFor } from "./date";
import { isValidIntervalSequence } from "./settings";
import type {
  CardLastRating,
  ReviewCard,
  ReviewRating,
} from "./types";

export const RATING_VALUES: readonly ReviewRating[] = [
  "remembered",
  "fuzzy",
  "forgotten",
];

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
): ReviewCard {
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
 * 复习打卡并返回一张新卡：
 * - remembered（记得）：推进到下一间隔；已在最后一项则保持最长间隔；
 * - fuzzy（模糊）：保持当前间隔档位，按当前间隔重新排期；
 * - forgotten（忘记）：回到第一间隔，忘记次数 +1。
 */
export function reviewCard(
  card: ReviewCard,
  rating: ReviewRating,
  now: number,
  intervals: readonly number[],
): ReviewCard {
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
export function previewReview(
  card: ReviewCard,
  rating: ReviewRating,
  now: number,
  intervals: readonly number[],
): { next: ReviewCard; intervalDays: number } {
  const next = reviewCard(card, rating, now, intervals);
  return { next, intervalDays: next.lastIntervalDays };
}
