import { describe, expect, it } from "vitest";
import {
  DEFAULT_INTERVALS,
  formatIntervals,
  getDefaultSettings,
  isValidIntervalSequence,
  parseIntervalInput,
} from "../src/core/settings";

describe("默认配置", () => {
  it("默认间隔为 1/3/7/14/30/60 天，默认每天 08:00 提醒并允许稍后 60 分钟", () => {
    const settings = getDefaultSettings();
    expect(settings.intervals).toEqual([...DEFAULT_INTERVALS]);
    expect(settings.intervals).toEqual([1, 3, 7, 14, 30, 60]);
    expect(settings.reminderEnabled).toBe(true);
    expect(settings.reminderTime).toBe("08:00");
    expect(settings.snoozeMinutes).toBe(60);
    expect(settings.showStatusBar).toBe(true);
  });

  it("返回新数组，修改返回值不会污染下一次默认配置", () => {
    const first = getDefaultSettings();
    first.intervals.push(999);
    expect(getDefaultSettings().intervals).toEqual([1, 3, 7, 14, 30, 60]);
  });
});

describe("parseIntervalInput", () => {
  it("接受英文逗号、中文逗号、顿号、分号、空格与换行", () => {
    for (const input of [
      "1,3,7,14,30,60",
      "1， 3， 7， 14， 30， 60",
      "1、3、7、14、30、60",
      "1;3;7;14;30;60",
      "1 3 7 14 30 60",
      "  1,\n3, 7,14,30,60, ",
    ]) {
      const result = parseIntervalInput(input);
      expect(result).toEqual({ ok: true, intervals: [1, 3, 7, 14, 30, 60] });
    }
  });

  it("支持单个间隔与自定义递增序列", () => {
    expect(parseIntervalInput("2")).toEqual({ ok: true, intervals: [2] });
    expect(parseIntervalInput("2 5 9 20")).toEqual({
      ok: true,
      intervals: [2, 5, 9, 20],
    });
  });

  it.each([
    ["", "请至少"],
    ["   ", "请至少"],
    ["1, 0, 3", "1–3650"],
    ["1, -2", "不是有效"],
    ["1, 2.5, 4", "不是有效"],
    ["1, abc", "不是有效"],
    ["1, 3660", "1–3650"],
    ["3, 1, 7", "严格递增"],
    ["1, 3, 3", "严格递增"],
    ["1, 3, 2", "严格递增"],
  ])("拒绝非法输入 %j 并给出中文原因", (input, messagePart) => {
    const result = parseIntervalInput(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(messagePart);
  });

  it("超过 50 个间隔会拒绝", () => {
    const many = Array.from({ length: 51 }, (_, index) => index + 1).join(",");
    const result = parseIntervalInput(many);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("1–50");
  });
});

describe("isValidIntervalSequence 与展示", () => {
  it("只接受严格递增的正整数数组", () => {
    expect(isValidIntervalSequence([1, 3, 7])).toBe(true);
    expect(isValidIntervalSequence([])).toBe(false);
    expect(isValidIntervalSequence([1, 1])).toBe(false);
    expect(isValidIntervalSequence([1.5, 3])).toBe(false);
    expect(isValidIntervalSequence(["1", "3"])).toBe(false);
    expect(isValidIntervalSequence(null)).toBe(false);
  });

  it("formatIntervals 展示路径式预览", () => {
    expect(formatIntervals([1, 3, 7, 14, 30, 60])).toBe(
      "1 天 → 3 天 → 7 天 → 14 天 → 30 天 → 60 天",
    );
  });
});
