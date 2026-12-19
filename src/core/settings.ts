import type { PluginSettings } from "./types";

export const DEFAULT_INTERVALS = [1, 3, 7, 14, 30, 60] as const;
export const DEFAULT_REMINDER_TIME = "08:00";
export const DEFAULT_SNOOZE_MINUTES = 60;
export const MIN_INTERVAL_DAYS = 1;
export const MAX_INTERVAL_DAYS = 3650;
export const MAX_INTERVAL_COUNT = 50;

/** 返回一份全新的默认设置，避免调用方修改共享数组。 */
export function getDefaultSettings(): PluginSettings {
  return {
    intervals: [...DEFAULT_INTERVALS],
    reminderEnabled: true,
    reminderTime: DEFAULT_REMINDER_TIME,
    snoozeMinutes: DEFAULT_SNOOZE_MINUTES,
    showStatusBar: true,
  };
}

/** 校验数字数组是否为正整数、严格递增、范围合理的间隔序列。 */
export function isValidIntervalSequence(value: unknown): value is number[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_INTERVAL_COUNT) {
    return false;
  }
  let previous = 0;
  for (const item of value) {
    if (
      typeof item !== "number" ||
      !Number.isInteger(item) ||
      item < MIN_INTERVAL_DAYS ||
      item > MAX_INTERVAL_DAYS ||
      item <= previous
    ) {
      return false;
    }
    previous = item;
  }
  return true;
}

export type IntervalParseResult =
  | { ok: true; intervals: number[] }
  | { ok: false; error: string };

/** 解析设置页里的间隔输入，例如 “1, 3, 7, 14, 30, 60”。 */
export function parseIntervalInput(input: string): IntervalParseResult {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "请至少填写一个间隔天数。" };
  }
  const parts = trimmed.split(/[\s,，、;；]+/u).filter((part) => part.length > 0);
  if (parts.length === 0 || parts.length > MAX_INTERVAL_COUNT) {
    return {
      ok: false,
      error: `请填写 1–${MAX_INTERVAL_COUNT} 个间隔天数。`,
    };
  }

  const intervals: number[] = [];
  for (const part of parts) {
    if (!/^\d+$/.test(part)) {
      return { ok: false, error: `“${part}” 不是有效的正整数天数。` };
    }
    const days = Number(part);
    if (
      !Number.isSafeInteger(days) ||
      days < MIN_INTERVAL_DAYS ||
      days > MAX_INTERVAL_DAYS
    ) {
      return {
        ok: false,
        error: `间隔须为 ${MIN_INTERVAL_DAYS}–${MAX_INTERVAL_DAYS} 天的正整数。`,
      };
    }
    const previous = intervals[intervals.length - 1];
    if (previous !== undefined && days <= previous) {
      return {
        ok: false,
        error: `间隔必须严格递增：${previous} 天后不能再填 ${days} 天。`,
      };
    }
    intervals.push(days);
  }
  return { ok: true, intervals };
}

/** 把间隔序列格式化成可读的一行预览。 */
export function formatIntervals(intervals: readonly number[]): string {
  return intervals.map((days) => `${days} 天`).join(" → ");
}
