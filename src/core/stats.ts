import {
  addLocalDays,
  calendarDayDiff,
  dateKey,
  getOverdueDays,
  startOfLocalDay,
} from "./date";
import { getCardKey, type ReviewCard } from "./types";

export type DueKind = "overdue" | "due" | "upcoming";

export interface DueDescription {
  kind: DueKind;
  days: number;
  text: string;
}

export interface ReviewStats {
  totalCards: number;
  dueCount: number;
  overdueCount: number;
  reviewedToday: number;
  streakDays: number;
}

export interface HeatmapCell {
  dateKey: string;
  timestamp: number;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  label: string;
  isToday: boolean;
}

export interface UpcomingDateGroup {
  /** 该组所在本地日期的 00:00 时间戳。 */
  dueAt: number;
  /** 该组本地日期，格式 YYYY-MM-DD。 */
  dateKey: string;
  cards: ReviewCard[];
}

/** 到期卡片按到期时间从早到晚排列，其次按路径稳定排序。 */
export function sortCardsByDue(cards: readonly ReviewCard[]): ReviewCard[] {
  return [...cards].sort(
    (a, b) =>
      a.nextReviewAt - b.nextReviewAt ||
      getCardKey(a).localeCompare(getCardKey(b), "zh-CN"),
  );
}

export function getDueCards(cards: readonly ReviewCard[], now: number): ReviewCard[] {
  return sortCardsByDue(cards.filter((card) => card.nextReviewAt <= now));
}

export function getUpcomingCards(
  cards: readonly ReviewCard[],
  now: number,
): ReviewCard[] {
  return sortCardsByDue(cards.filter((card) => card.nextReviewAt > now));
}

/**
 * 按到期所在的本地日期给卡片分组，供总览的“未来安排”按日期展示。
 * 组按日期从近到远排列，组内沿用 sortCardsByDue 的顺序。
 */
export function groupCardsByDueDate(cards: readonly ReviewCard[]): UpcomingDateGroup[] {
  const groups = new Map<number, UpcomingDateGroup>();
  for (const card of sortCardsByDue(cards)) {
    const dueAt = startOfLocalDay(card.nextReviewAt);
    const existing = groups.get(dueAt);
    if (existing) {
      existing.cards.push(card);
    } else {
      groups.set(dueAt, { dueAt, dateKey: dateKey(dueAt), cards: [card] });
    }
  }
  return [...groups.values()];
}

/** 生成卡片到期状态的中文描述，例如“已逾期 2 天”“今天到期”“3 天后”。 */
export function describeDue(card: ReviewCard, now: number): DueDescription {
  if (card.nextReviewAt <= now) {
    const overdueDays = getOverdueDays(card.nextReviewAt, now);
    if (overdueDays > 0) {
      return {
        kind: "overdue",
        days: overdueDays,
        text: `已逾期 ${overdueDays} 天`,
      };
    }
    return { kind: "due", days: 0, text: "今天到期" };
  }
  const days = Math.max(1, calendarDayDiff(now, card.nextReviewAt));
  return {
    kind: "upcoming",
    days,
    text: days === 1 ? "明天" : `${days} 天后`,
  };
}

/**
 * 连续打卡天数：从今天往回数；如果今天还没打卡，则从昨天往回数。
 * 昨天与今天都没打卡时为 0。
 */
export function calculateStreak(
  activity: Readonly<Record<string, number>>,
  now: number,
): number {
  let cursor = startOfLocalDay(now);
  if ((activity[dateKey(cursor)] ?? 0) <= 0) {
    cursor = addLocalDays(cursor, -1);
  }
  let streak = 0;
  // 上限只是防御损坏数据造成无限循环；正常数据远小于这个数字。
  while ((activity[dateKey(cursor)] ?? 0) > 0 && streak < 100_000) {
    streak += 1;
    cursor = addLocalDays(cursor, -1);
  }
  return streak;
}

export function getReviewStats(
  cards: readonly ReviewCard[],
  activity: Readonly<Record<string, number>>,
  now: number,
): ReviewStats {
  const due = getDueCards(cards, now);
  const overdueCount = due.filter(
    (card) => getOverdueDays(card.nextReviewAt, now) > 0,
  ).length;
  return {
    totalCards: cards.length,
    dueCount: due.length,
    overdueCount,
    reviewedToday: activity[dateKey(now)] ?? 0,
    streakDays: calculateStreak(activity, now),
  };
}

function activityLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 6) return 3;
  return 4;
}

/** 生成截至 today 的打卡热力图数据（默认最近 8 周）。 */
export function buildHeatmap(
  activity: Readonly<Record<string, number>>,
  now: number,
  days = 56,
): HeatmapCell[] {
  const totalDays = Math.max(1, Math.min(365, Math.trunc(days)));
  const todayStart = startOfLocalDay(now);
  const todayKey = dateKey(now);
  const cells: HeatmapCell[] = [];
  for (let offset = totalDays - 1; offset >= 0; offset -= 1) {
    const timestamp = addLocalDays(todayStart, -offset);
    const key = dateKey(timestamp);
    const count = Math.max(0, Math.trunc(activity[key] ?? 0));
    cells.push({
      dateKey: key,
      timestamp,
      count,
      level: activityLevel(count),
      label: count > 0 ? `${key}：打卡 ${count} 次` : `${key}：未打卡`,
      isToday: key === todayKey,
    });
  }
  return cells;
}
