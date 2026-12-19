import { isDateKey, isValidReminderTime } from "../core/date";
import { RATING_VALUES, clampIntervalIndex } from "../core/scheduler";
import {
  DEFAULT_SNOOZE_MINUTES,
  getDefaultSettings,
  isValidIntervalSequence,
} from "../core/settings";
import type {
  CardLastRating,
  PluginData,
  PluginSettings,
  ReminderMeta,
  ReviewCard,
} from "../core/types";

export const SCHEMA_VERSION = 1;

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function normalizeSettings(raw: unknown): PluginSettings {
  const defaults = getDefaultSettings();
  if (!isRecord(raw)) return defaults;

  const intervals = isValidIntervalSequence(raw.intervals)
    ? [...raw.intervals]
    : defaults.intervals;
  const reminderTime = isValidReminderTime(raw.reminderTime)
    ? raw.reminderTime
    : defaults.reminderTime;
  const snoozeMinutes =
    typeof raw.snoozeMinutes === "number" &&
    Number.isInteger(raw.snoozeMinutes) &&
    raw.snoozeMinutes >= 1 &&
    raw.snoozeMinutes <= 1440
      ? raw.snoozeMinutes
      : DEFAULT_SNOOZE_MINUTES;

  return {
    intervals,
    reminderEnabled:
      typeof raw.reminderEnabled === "boolean"
        ? raw.reminderEnabled
        : defaults.reminderEnabled,
    reminderTime,
    snoozeMinutes,
    showStatusBar:
      typeof raw.showStatusBar === "boolean"
        ? raw.showStatusBar
        : defaults.showStatusBar,
  };
}

function normalizeCard(
  notePath: string,
  raw: unknown,
  intervals: readonly number[],
): ReviewCard | null {
  if (!isRecord(raw)) return null;
  const firstLearnedAt = raw.firstLearnedAt;
  const lastReviewedAt = raw.lastReviewedAt;
  const nextReviewAt = raw.nextReviewAt;
  if (
    !isFiniteNumber(firstLearnedAt) ||
    firstLearnedAt < 0 ||
    !isFiniteNumber(lastReviewedAt) ||
    lastReviewedAt < 0 ||
    !isFiniteNumber(nextReviewAt) ||
    nextReviewAt < 0
  ) {
    return null;
  }

  const intervalIndex = clampIntervalIndex(
    isFiniteNumber(raw.intervalIndex) ? raw.intervalIndex : 0,
    intervals,
  );
  const reviewCount =
    typeof raw.reviewCount === "number" &&
    Number.isInteger(raw.reviewCount) &&
    raw.reviewCount >= 1
      ? raw.reviewCount
      : 1;
  const lapseCount =
    typeof raw.lapseCount === "number" &&
    Number.isInteger(raw.lapseCount) &&
    raw.lapseCount >= 0
      ? raw.lapseCount
      : 0;

  let lastRating: CardLastRating = "learned";
  if (
    raw.lastRating === "learned" ||
    RATING_VALUES.includes(raw.lastRating as (typeof RATING_VALUES)[number])
  ) {
    lastRating = raw.lastRating as CardLastRating;
  }
  const candidateInterval = raw.lastIntervalDays;
  const lastIntervalDays =
    typeof candidateInterval === "number" &&
    Number.isInteger(candidateInterval) &&
    candidateInterval >= 1
      ? candidateInterval
      : (intervals[intervalIndex] ?? 1);

  return {
    notePath,
    firstLearnedAt,
    lastReviewedAt,
    nextReviewAt,
    intervalIndex,
    reviewCount,
    lapseCount,
    lastRating,
    lastIntervalDays,
  };
}

function normalizeMeta(raw: unknown): ReminderMeta {
  if (!isRecord(raw)) {
    return { lastReminderDate: null, snoozedUntil: null };
  }
  return {
    lastReminderDate: isDateKey(raw.lastReminderDate) ? raw.lastReminderDate : null,
    snoozedUntil:
      isFiniteNumber(raw.snoozedUntil) && raw.snoozedUntil >= 0
        ? raw.snoozedUntil
        : null,
  };
}

function normalizeActivity(raw: unknown): Record<string, number> {
  const result: Record<string, number> = {};
  if (!isRecord(raw)) return result;
  for (const [key, value] of Object.entries(raw)) {
    if (
      isDateKey(key) &&
      typeof value === "number" &&
      Number.isInteger(value) &&
      value > 0
    ) {
      result[key] = value;
    }
  }
  return result;
}

/**
 * 把 loadData() 返回的未知数据规整成当前版本的数据结构。
 * 缺失字段补默认值，损坏的卡片丢弃，合法记录保持原值且不修改入参。
 */
export function normalizePluginData(raw: unknown): PluginData {
  const source = isRecord(raw) ? raw : {};
  const settings = normalizeSettings(source.settings);
  const cards: Record<string, ReviewCard> = {};

  if (isRecord(source.cards)) {
    for (const [notePath, rawCard] of Object.entries(source.cards)) {
      if (notePath.length === 0) continue;
      const card = normalizeCard(notePath, rawCard, settings.intervals);
      if (card) cards[notePath] = card;
    }
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    settings,
    cards,
    meta: normalizeMeta(source.meta),
    activity: normalizeActivity(source.activity),
  };
}

export function createEmptyPluginData(): PluginData {
  return normalizePluginData(null);
}
