import { dateKey, reminderTimeOnDay } from "./date";
import type { ReminderMeta } from "./types";

export interface ReminderCheckInput {
  now: number;
  enabled: boolean;
  dueCount: number;
  reminderTime: string;
  meta: ReminderMeta;
}

/**
 * 是否应该弹出“今日待复习”汇总提醒。
 *
 * 规则：
 * 1. 提醒开关关闭或没有到期卡片时不提醒；
 * 2. 有尚未到期的稍后提醒时静默等待，到期后优先补发；
 * 3. 未到每日提醒时间不提醒；
 * 4. 同一天只自动提醒一次（稍后提醒的再次弹出除外）。
 */
export function shouldSendReminder(input: ReminderCheckInput): boolean {
  if (!input.enabled || input.dueCount <= 0) return false;

  const snoozedUntil = input.meta.snoozedUntil;
  if (snoozedUntil !== null) {
    if (input.now < snoozedUntil) return false;
    return true;
  }

  if (input.now < reminderTimeOnDay(input.now, input.reminderTime)) return false;
  return input.meta.lastReminderDate !== dateKey(input.now);
}
