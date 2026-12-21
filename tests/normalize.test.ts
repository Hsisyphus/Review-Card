import { describe, expect, it } from "vitest";
import { createEmptyPluginData, normalizePluginData } from "../src/data/normalize";

function local(year: number, month: number, day: number): number {
  return new Date(year, month - 1, day, 0, 0, 0, 0).getTime();
}

function validCard() {
  return {
    notePath: "笔记.md",
    firstLearnedAt: local(2026, 12, 1),
    lastReviewedAt: local(2026, 12, 2),
    nextReviewAt: local(2026, 12, 5),
    intervalIndex: 1,
    reviewCount: 2,
    lapseCount: 0,
    lastRating: "remembered",
    lastIntervalDays: 3,
  };
}

describe("normalizePluginData", () => {
  it("空数据生成默认设置与空卡片表", () => {
    for (const raw of [null, undefined, {}, "bad", []]) {
      const data = normalizePluginData(raw);
      expect(data.schemaVersion).toBe(2);
      expect(data.settings.intervals).toEqual([1, 3, 7, 14, 30, 60]);
      expect(data.settings.reminderTime).toBe("08:00");
      expect(data.cards).toEqual({});
      expect(data.meta).toEqual({ lastReminderDate: null, snoozedUntil: null });
      expect(data.activity).toEqual({});
    }
    expect(createEmptyPluginData().settings.snoozeMinutes).toBe(60);
  });

  it("保留合法设置与合法卡片，不修改入参", () => {
    const raw = {
      schemaVersion: 99,
      settings: {
        intervals: [2, 5, 9, 20],
        reminderEnabled: false,
        reminderTime: "23:30",
        snoozeMinutes: 15,
        showStatusBar: false,
        unknown: "ignored",
      },
      cards: { "笔记.md": validCard() },
      meta: { lastReminderDate: "2026-12-19", snoozedUntil: 123456 },
      activity: { "2026-12-19": 3 },
    };
    const before = structuredClone(raw);
    const data = normalizePluginData(raw);

    expect(raw).toEqual(before);
    expect(data.schemaVersion).toBe(2);
    expect(data.settings).toEqual({
      intervals: [2, 5, 9, 20],
      reminderEnabled: false,
      reminderTime: "23:30",
      snoozeMinutes: 15,
      showStatusBar: false,
    });
    expect(data.cards["笔记.md"]).toEqual({ kind: "note", ...validCard() });
    expect(data.meta).toEqual({ lastReminderDate: "2026-12-19", snoozedUntil: 123456 });
    expect(data.activity).toEqual({ "2026-12-19": 3 });
    expect(data.settings.intervals).not.toBe(raw.settings.intervals);
  });

  it("非法设置逐项回退默认值", () => {
    const data = normalizePluginData({
      settings: {
        intervals: [3, 2],
        reminderEnabled: "yes",
        reminderTime: "25:00",
        snoozeMinutes: 0,
        showStatusBar: 1,
      },
    });
    expect(data.settings).toEqual({
      intervals: [1, 3, 7, 14, 30, 60],
      reminderEnabled: true,
      reminderTime: "08:00",
      snoozeMinutes: 60,
      showStatusBar: true,
    });
  });

  it("过滤损坏卡片、补可选字段并钳制越界下标", () => {
    const data = normalizePluginData({
      settings: { intervals: [1, 3, 7] },
      cards: {
        "损坏.md": { notePath: "x", firstLearnedAt: "昨天" },
        "最小合法.md": {
          notePath: "旧路径.md",
          firstLearnedAt: local(2026, 1, 1),
          lastReviewedAt: local(2026, 1, 2),
          nextReviewAt: local(2026, 1, 3),
        },
        "越界.md": { ...validCard(), notePath: "越界.md", intervalIndex: 99, reviewCount: 0, lastRating: "wrong", lastIntervalDays: -1 },
        "模糊.md": { ...validCard(), notePath: "模糊.md", lastRating: "fuzzy", lapseCount: 2 },
        "空": null,
      },
    });
    expect(Object.keys(data.cards)).toEqual(["最小合法.md", "越界.md", "模糊.md"]);
    expect(data.cards["最小合法.md"]).toMatchObject({
      kind: "note",
      notePath: "最小合法.md",
      intervalIndex: 0,
      reviewCount: 1,
      lapseCount: 0,
      lastRating: "learned",
      lastIntervalDays: 1,
    });
    expect(data.cards["越界.md"]).toMatchObject({
      intervalIndex: 2,
      reviewCount: 1,
      lapseCount: 0,
      lastRating: "learned",
      lastIntervalDays: 7,
    });
    expect(data.cards["模糊.md"]).toMatchObject({ lastRating: "fuzzy", lapseCount: 2 });
  });

  it("过滤非法活动、元数据并保留日期键计数", () => {
    const data = normalizePluginData({
      activity: {
        "2026-12-19": 2,
        "2026-12-18": 0,
        "2026-12-17": -3,
        "not-a-date": 2,
        "2026-12-16": 1.5,
      },
      meta: { lastReminderDate: "昨天", snoozedUntil: -1 },
    });
    expect(data.activity).toEqual({ "2026-12-19": 2 });
    expect(data.meta).toEqual({ lastReminderDate: null, snoozedUntil: null });
  });

  it("读取自定义主题，规范主题键并保留排期字段", () => {
    const sourceTopic = {
      kind: "topic",
      topicId: "tcp-congestion",
      title: "  TCP   拥塞控制 ",
      firstLearnedAt: local(2026, 12, 21) + 10 * 60 * 60 * 1000,
      lastReviewedAt: local(2026, 12, 21) + 10 * 60 * 60 * 1000,
      nextReviewAt: local(2026, 12, 22),
      intervalIndex: 0,
      reviewCount: 1,
      lapseCount: 0,
      lastRating: "learned",
      lastIntervalDays: 1,
    };
    const data = normalizePluginData({
      cards: {
        "旧笔记.md": validCard(),
        "topic:tcp-congestion": sourceTopic,
      },
    });

    expect(Object.keys(data.cards)).toEqual(["旧笔记.md", "topic:tcp-congestion"]);
    expect(data.cards["旧笔记.md"]).toMatchObject({
      kind: "note",
      notePath: "旧笔记.md",
    });
    expect(data.cards["topic:tcp-congestion"]).toEqual({
      ...sourceTopic,
      title: "TCP 拥塞控制",
    });
  });

  it("兼容旧主题键、规范错位键并过滤缺少名称或标识的损坏主题", () => {
    const base = {
      kind: "topic",
      firstLearnedAt: local(2026, 12, 1),
      lastReviewedAt: local(2026, 12, 2),
      nextReviewAt: local(2026, 12, 5),
      intervalIndex: 1,
      reviewCount: 2,
      lapseCount: 0,
      lastRating: "remembered",
      lastIntervalDays: 3,
    };
    const data = normalizePluginData({
      settings: { intervals: [1, 3, 7] },
      cards: {
        "topic:legacy": { ...base, title: "旧数据主题" },
        "旧键": { ...base, topicId: "canonical", title: "规范主题" },
        "topic:empty-title": { ...base, topicId: "empty-title", title: "   " },
        "损坏主题": { ...base, title: "缺少 topicId" },
        "topic:bad-number": { ...base, topicId: "bad-number", title: "坏排期", intervalIndex: 99 },
      },
    });
    expect(Object.keys(data.cards)).toEqual([
      "topic:legacy",
      "topic:canonical",
      "topic:bad-number",
    ]);
    expect(data.cards["topic:legacy"]).toMatchObject({
      kind: "topic",
      topicId: "legacy",
      title: "旧数据主题",
    });
    expect(data.cards["topic:canonical"]).toMatchObject({
      kind: "topic",
      topicId: "canonical",
      title: "规范主题",
    });
    expect(data.cards["topic:bad-number"]).toMatchObject({
      kind: "topic",
      intervalIndex: 2,
      lastIntervalDays: 3,
    });
  });
});
