import { describe, expect, it } from "vitest";
import {
  buildHeatmap,
  calculateStreak,
  describeDue,
  getDueCards,
  getReviewStats,
  getUpcomingCards,
  groupCardsByDueDate,
} from "../src/core/stats";
import { getCardKey, type ReviewCard, type TopicReviewCard } from "../src/core/types";

function local(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
): number {
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

function card(path: string, nextReviewAt: number): ReviewCard {
  return {
    kind: "note",
    notePath: path,
    firstLearnedAt: local(2026, 12, 1),
    lastReviewedAt: local(2026, 12, 18, 10),
    nextReviewAt,
    intervalIndex: 1,
    reviewCount: 2,
    lapseCount: 0,
    lastRating: "remembered",
    lastIntervalDays: 3,
  };
}

function topicCard(
  topicId: string,
  title: string,
  nextReviewAt: number,
): TopicReviewCard {
  return {
    kind: "topic",
    topicId,
    title,
    firstLearnedAt: local(2026, 12, 1),
    lastReviewedAt: local(2026, 12, 18, 10),
    nextReviewAt,
    intervalIndex: 1,
    reviewCount: 2,
    lapseCount: 0,
    lastRating: "remembered",
    lastIntervalDays: 3,
  };
}

describe("到期分组与描述", () => {
  const now = local(2026, 12, 19, 10);
  const cards = [
    card("c-未来.md", local(2026, 12, 22)),
    card("b-今天.md", local(2026, 12, 19)),
    card("a-逾期.md", local(2026, 12, 18)),
    card("d-更晚.md", local(2026, 12, 20)),
  ];

  it("待复习包含今天与逾期，按到期时间从早到晚排序", () => {
    expect(getDueCards(cards, now).map((item) => getCardKey(item))).toEqual([
      "a-逾期.md",
      "b-今天.md",
    ]);
    expect(getUpcomingCards(cards, now).map((item) => getCardKey(item))).toEqual([
      "d-更晚.md",
      "c-未来.md",
    ]);
  });

  it("describeDue 给出逾期、今日到期与未来天数", () => {
    expect(describeDue(card("x", local(2026, 12, 18)), now)).toEqual({
      kind: "overdue",
      days: 1,
      text: "已逾期 1 天",
    });
    expect(describeDue(card("x", local(2026, 12, 19)), now)).toEqual({
      kind: "due",
      days: 0,
      text: "今天到期",
    });
    expect(describeDue(card("x", local(2026, 12, 20)), now)).toEqual({
      kind: "upcoming",
      days: 1,
      text: "明天",
    });
    expect(describeDue(card("x", local(2026, 12, 22)), now).text).toBe("3 天后");
  });

  it("groupCardsByDueDate 按本地到期日期分组，组内保持稳定排序", () => {
    const grouped = groupCardsByDueDate([
      card("12-22.md", local(2026, 12, 22)),
      card("12-20-b.md", local(2026, 12, 20, 18)),
      card("12-20-a.md", local(2026, 12, 20, 8)),
      card("12-18.md", local(2026, 12, 18)),
    ]);

    expect(grouped).toEqual([
      {
        dueAt: local(2026, 12, 18),
        dateKey: "2026-12-18",
        cards: [expect.objectContaining({ notePath: "12-18.md" })],
      },
      {
        dueAt: local(2026, 12, 20),
        dateKey: "2026-12-20",
        cards: [
          expect.objectContaining({ notePath: "12-20-a.md" }),
          expect.objectContaining({ notePath: "12-20-b.md" }),
        ],
      },
      {
        dueAt: local(2026, 12, 22),
        dateKey: "2026-12-22",
        cards: [expect.objectContaining({ notePath: "12-22.md" })],
      },
    ]);
    expect(grouped.map((group) => group.cards.length)).toEqual([1, 2, 1]);
    expect(groupCardsByDueDate([])).toEqual([]);
  });
});

describe("自定义主题参与到期队列、分组与统计", () => {
  const now = local(2026, 12, 21, 10);

  it("主题和笔记按同一到期时间排序，保留各自的稳定键", () => {
    const note = card("计算机网络.md", local(2026, 12, 21));
    const topic = topicCard("tcp", "TCP 拥塞控制", local(2026, 12, 20));
    const upcomingTopic = topicCard("os", "操作系统", local(2026, 12, 23));

    expect(getDueCards([note, topic, upcomingTopic], now).map(getCardKey)).toEqual([
      "topic:tcp",
      "计算机网络.md",
    ]);
    expect(getUpcomingCards([note, topic, upcomingTopic], now).map(getCardKey)).toEqual([
      "topic:os",
    ]);
    expect(groupCardsByDueDate([topic, note]).map((group) => group.dateKey)).toEqual([
      "2026-12-20",
      "2026-12-21",
    ]);
  });

  it("主题计入总卡数、待复习与逾期统计", () => {
    const stats = getReviewStats(
      [
        card("笔记.md", local(2026, 12, 22)),
        topicCard("tcp", "TCP 拥塞控制", local(2026, 12, 20)),
      ],
      {},
      now,
    );
    expect(stats).toMatchObject({ totalCards: 2, dueCount: 1, overdueCount: 1 });
  });
});

describe("连续打卡天数", () => {
  const activity = {
    "2026-12-15": 1,
    "2026-12-16": 2,
    "2026-12-17": 1,
    "2026-12-18": 3,
    "2026-12-19": 2,
  };

  it("包含今天的连续区间", () => {
    expect(calculateStreak(activity, local(2026, 12, 19, 10))).toBe(5);
  });

  it("今天还没打卡时，从昨天开始统计连续历史", () => {
    expect(calculateStreak(activity, local(2026, 12, 20, 10))).toBe(5);
    expect(calculateStreak({ "2026-12-18": 1 }, local(2026, 12, 19, 10))).toBe(1);
  });

  it("断档后归零或只统计最近一段，跨年也能连续", () => {
    expect(calculateStreak({}, local(2026, 12, 19))).toBe(0);
    expect(
      calculateStreak(
        { "2026-12-15": 1, "2026-12-16": 1, "2026-12-18": 1, "2026-12-19": 1 },
        local(2026, 12, 19),
      ),
    ).toBe(2);
    expect(
      calculateStreak(
        { "2026-12-31": 1, "2027-01-01": 2, "2027-01-02": 1 },
        local(2027, 1, 2),
      ),
    ).toBe(3);
  });
});

describe("统计与热力图", () => {
  const now = local(2026, 12, 19, 10);
  const cards = [
    card("a", local(2026, 12, 17)),
    card("b", local(2026, 12, 18)),
    card("c", local(2026, 12, 19)),
    card("d", local(2026, 12, 22)),
  ];
  const activity = { "2026-12-18": 1, "2026-12-19": 4 };

  it("统计待复习、逾期、总数、今日打卡与连续天数", () => {
    expect(getReviewStats(cards, activity, now)).toEqual({
      totalCards: 4,
      dueCount: 3,
      overdueCount: 2,
      reviewedToday: 4,
      streakDays: 2,
    });
  });

  it("热力图默认 56 个格子，最后一个是今天且等级正确", () => {
    const heatmap = buildHeatmap(activity, now);
    expect(heatmap).toHaveLength(56);
    expect(heatmap[0]?.dateKey).toBe("2026-10-25");
    expect(heatmap[heatmap.length - 1]).toMatchObject({
      dateKey: "2026-12-19",
      count: 4,
      level: 3,
      isToday: true,
      label: "2026-12-19：打卡 4 次",
    });
    expect(heatmap.find((cell) => cell.dateKey === "2026-12-18")?.level).toBe(1);
    expect(heatmap.find((cell) => cell.dateKey === "2026-12-17")).toMatchObject({
      count: 0,
      level: 0,
      label: "2026-12-17：未打卡",
    });
  });

  it("热力图支持自定义天数与不同等级阈值", () => {
    const rich = {
      "2026-12-19": 10,
      "2026-12-18": 7,
      "2026-12-17": 6,
      "2026-12-16": 3,
      "2026-12-15": 1,
    };
    const heatmap = buildHeatmap(rich, now, 5);
    expect(heatmap.map((cell) => cell.level)).toEqual([1, 2, 3, 4, 4]);
  });
});
