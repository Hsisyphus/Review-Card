import { describe, expect, it } from "vitest";
import {
  clampIntervalIndex,
  createReviewCard,
  createTopicReviewCard,
  normalizeTopicTitle,
  previewReview,
  reviewCard,
} from "../src/core/scheduler";
import type { ReviewRating } from "../src/core/types";

const INTERVALS = [1, 3, 7, 14, 30, 60];

/** 用本地时间构造测试时间戳，避免测试依赖机器时区。 */
function local(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
): number {
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

describe("createReviewCard —— 首次学习打卡", () => {
  it("记录首次学习时间，并按第一间隔安排次日零点复习", () => {
    const now = local(2026, 12, 19, 10, 30);
    const card = createReviewCard("计算机网络/错题.md", now, INTERVALS);

    expect(card).toEqual({
      kind: "note",
      notePath: "计算机网络/错题.md",
      firstLearnedAt: now,
      lastReviewedAt: now,
      nextReviewAt: local(2026, 12, 20),
      intervalIndex: 0,
      reviewCount: 1,
      lapseCount: 0,
      lastRating: "learned",
      lastIntervalDays: 1,
    });
  });

  it("跨年与闰日都按本地日历日计算", () => {
    const newCard = createReviewCard("a.md", local(2026, 12, 31, 23, 59), INTERVALS);
    expect(newCard.nextReviewAt).toBe(local(2027, 1, 1));

    const leap = createReviewCard("b.md", local(2028, 2, 28, 18), [1, 3]);
    expect(leap.nextReviewAt).toBe(local(2028, 2, 29));
  });

  it("拒绝空序列、非递增序列和空路径", () => {
    const now = local(2026, 12, 19);
    expect(() => createReviewCard("a.md", now, [])).toThrow();
    expect(() => createReviewCard("a.md", now, [3, 3])).toThrow();
    expect(() => createReviewCard("a.md", now, [3, 2])).toThrow();
    expect(() => createReviewCard("", now, INTERVALS)).toThrow();
    expect(() => createReviewCard("a.md", Number.NaN, INTERVALS)).toThrow();
  });
});

describe("reviewCard —— 评分与间隔推进", () => {
  it("记得：推进一个档位并更新下次日期、次数与上次评价", () => {
    const first = createReviewCard("a.md", local(2026, 12, 19, 10), INTERVALS);
    const now = local(2026, 12, 20, 9);
    const second = reviewCard(first, "remembered", now, INTERVALS);

    expect(second.intervalIndex).toBe(1);
    expect(second.lastIntervalDays).toBe(3);
    expect(second.nextReviewAt).toBe(local(2026, 12, 23));
    expect(second.lastReviewedAt).toBe(now);
    expect(second.firstLearnedAt).toBe(first.firstLearnedAt);
    expect(second.reviewCount).toBe(2);
    expect(second.lapseCount).toBe(0);
    expect(second.lastRating).toBe("remembered");
  });

  it("忘记：从任意档位重置到第一档，并累计忘记次数", () => {
    const first = createReviewCard("a.md", local(2026, 12, 1, 10), INTERVALS);
    let card = first;
    card = reviewCard(card, "remembered", local(2026, 12, 2), INTERVALS);
    card = reviewCard(card, "remembered", local(2026, 12, 5), INTERVALS);
    expect(card.intervalIndex).toBe(2);

    const now = local(2026, 12, 12, 20);
    const forgotten = reviewCard(card, "forgotten", now, INTERVALS);
    expect(forgotten.intervalIndex).toBe(0);
    expect(forgotten.lastIntervalDays).toBe(1);
    expect(forgotten.nextReviewAt).toBe(local(2026, 12, 13));
    expect(forgotten.lapseCount).toBe(1);
    expect(forgotten.reviewCount).toBe(4);
    expect(forgotten.lastRating).toBe("forgotten");
  });

  it("模糊：保持当前档位，并按当前间隔重新排期", () => {
    const first = createReviewCard("a.md", local(2026, 12, 1), INTERVALS);
    const advanced = reviewCard(first, "remembered", local(2026, 12, 2), INTERVALS);
    const fuzzy = reviewCard(advanced, "fuzzy", local(2026, 12, 6, 15), INTERVALS);

    expect(fuzzy.intervalIndex).toBe(1);
    expect(fuzzy.lastIntervalDays).toBe(3);
    expect(fuzzy.nextReviewAt).toBe(local(2026, 12, 9));
    expect(fuzzy.reviewCount).toBe(3);
    expect(fuzzy.lapseCount).toBe(0);
  });

  it("连续记得会依次走完序列，最长间隔封顶后保持", () => {
    let card = createReviewCard("a.md", local(2026, 1, 1, 9), INTERVALS);
    const expectedIndexes = [1, 2, 3, 4, 5, 5];
    const expectedDays = [3, 7, 14, 30, 60, 60];

    for (let step = 0; step < expectedIndexes.length; step += 1) {
      card = reviewCard(
        card,
        "remembered",
        local(2026, 2, 1 + step, 9),
        INTERVALS,
      );
      expect(card.intervalIndex).toBe(expectedIndexes[step]);
      expect(card.lastIntervalDays).toBe(expectedDays[step]);
    }
    expect(card.reviewCount).toBe(7);
  });

  it("不修改传入的卡片（纯函数）", () => {
    const card = createReviewCard("a.md", local(2026, 12, 19, 10), INTERVALS);
    const snapshot = structuredClone(card);
    const next = reviewCard(card, "forgotten", local(2026, 12, 20), INTERVALS);

    expect(card).toEqual(snapshot);
    expect(next).not.toBe(card);
  });

  it("自定义序列与越界下标会安全处理", () => {
    const first = createReviewCard("a.md", local(2026, 12, 19), [2, 5, 9]);
    expect(first.lastIntervalDays).toBe(2);
    const next = reviewCard(first, "remembered", local(2026, 12, 21), [2, 5, 9]);
    expect(next.lastIntervalDays).toBe(5);
    expect(next.nextReviewAt).toBe(local(2026, 12, 26));

    const outOfRange = { ...first, intervalIndex: 99 };
    const clamped = reviewCard(outOfRange, "remembered", local(2026, 12, 25), [2, 5, 9]);
    expect(clamped.intervalIndex).toBe(2);
    expect(clamped.lastIntervalDays).toBe(9);
    expect(clampIntervalIndex(-4, INTERVALS)).toBe(0);
  });

  it("拒绝未知评分和非法的间隔序列", () => {
    const card = createReviewCard("a.md", local(2026, 12, 19), INTERVALS);
    expect(() =>
      reviewCard(card, "unknown" as ReviewRating, local(2026, 12, 20), INTERVALS),
    ).toThrow();
    expect(() => reviewCard(card, "remembered", local(2026, 12, 20), [2, 1])).toThrow();
    expect(() => reviewCard(card, "remembered", Number.NaN, INTERVALS)).toThrow();
  });

  it("previewReview 只预览，不改变原卡", () => {
    const card = createReviewCard("a.md", local(2026, 12, 19), INTERVALS);
    const before = structuredClone(card);
    const preview = previewReview(card, "remembered", local(2026, 12, 20), INTERVALS);

    expect(preview.intervalDays).toBe(3);
    expect(preview.next.nextReviewAt).toBe(local(2026, 12, 23));
    expect(card).toEqual(before);
  });
});

describe("自定义复习主题", () => {
  it("创建主题卡：无需笔记路径，复用第一间隔、首次时间与今日活动口径", () => {
    const now = local(2026, 12, 21, 10);
    const card = createTopicReviewCard(
      "topic-1",
      "  TCP   拥塞控制 ",
      now,
      INTERVALS,
    );
    expect(card).toEqual({
      kind: "topic",
      topicId: "topic-1",
      title: "TCP 拥塞控制",
      firstLearnedAt: now,
      lastReviewedAt: now,
      nextReviewAt: local(2026, 12, 22),
      intervalIndex: 0,
      reviewCount: 1,
      lapseCount: 0,
      lastRating: "learned",
      lastIntervalDays: 1,
    });
    expect("notePath" in card).toBe(false);
  });

  it("主题与笔记使用相同的记得/模糊/忘记规则，并保留主题身份与名称", () => {
    const first = createTopicReviewCard(
      "topic-2",
      "数据库范式",
      local(2026, 12, 1, 10),
      INTERVALS,
    );
    const remembered = reviewCard(
      first,
      "remembered",
      local(2026, 12, 2, 9),
      INTERVALS,
    );
    expect(remembered.kind).toBe("topic");
    expect(remembered.topicId).toBe("topic-2");
    expect(remembered.title).toBe("数据库范式");
    expect(remembered.lastIntervalDays).toBe(3);
    expect(remembered.nextReviewAt).toBe(local(2026, 12, 5));
    expect(remembered.reviewCount).toBe(2);

    const fuzzy = reviewCard(
      remembered,
      "fuzzy",
      local(2026, 12, 5, 9),
      INTERVALS,
    );
    expect(fuzzy.intervalIndex).toBe(1);
    expect(fuzzy.nextReviewAt).toBe(local(2026, 12, 8));

    const forgotten = reviewCard(
      fuzzy,
      "forgotten",
      local(2026, 12, 8, 9),
      INTERVALS,
    );
    expect(forgotten.intervalIndex).toBe(0);
    expect(forgotten.nextReviewAt).toBe(local(2026, 12, 9));
    expect(forgotten.lapseCount).toBe(1);
    expect(forgotten.title).toBe("数据库范式");
  });

  it("规范化主题名称并拒绝空名称、超长名称或空标识", () => {
    const now = local(2026, 12, 21);
    expect(normalizeTopicTitle("  线性代数\t特征值  ")).toBe("线性代数 特征值");
    expect(() => normalizeTopicTitle("   ")).toThrow("主题名称不能为空");
    expect(() => normalizeTopicTitle("字".repeat(121))).toThrow("不能超过 120");
    expect(() => createTopicReviewCard(" ", "主题", now, INTERVALS)).toThrow(
      "主题标识不能为空",
    );
    expect(() => createTopicReviewCard("id", "", now, INTERVALS)).toThrow(
      "主题名称不能为空",
    );
    expect(() => createTopicReviewCard("id", "主题", now, [])).toThrow();
  });

  it("预览与重命名字段不改变主题的原对象或身份", () => {
    const original = createTopicReviewCard(
      "topic-3",
      "操作系统",
      local(2026, 12, 1),
      INTERVALS,
    );
    const before = structuredClone(original);
    const preview = previewReview(
      original,
      "remembered",
      local(2026, 12, 2),
      INTERVALS,
    );
    expect(preview.next.kind).toBe("topic");
    expect(preview.next.topicId).toBe("topic-3");
    expect(preview.next.title).toBe("操作系统");
    expect(original).toEqual(before);

    const renamed = { ...original, title: "操作系统 · 进程" };
    expect(renamed.topicId).toBe(original.topicId);
    expect(renamed.firstLearnedAt).toBe(original.firstLearnedAt);
    expect(renamed.nextReviewAt).toBe(original.nextReviewAt);
  });
});
