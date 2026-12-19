import { describe, expect, it } from "vitest";
import { shouldSendReminder } from "../src/core/reminder";

function local(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
): number {
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

function input(overrides: Partial<Parameters<typeof shouldSendReminder>[0]> = {}) {
  return {
    now: local(2026, 12, 19, 8, 0),
    enabled: true,
    dueCount: 2,
    reminderTime: "08:00",
    meta: { lastReminderDate: null, snoozedUntil: null },
    ...overrides,
  };
}

describe("shouldSendReminder —— 到期汇总提醒", () => {
  it("提醒开启、有到期卡片且到达每日提醒时间时提醒", () => {
    expect(shouldSendReminder(input())).toBe(true);
    expect(shouldSendReminder(input({ now: local(2026, 12, 19, 10, 30) }))).toBe(true);
  });

  it("关闭提醒、没有到期卡片或未到提醒时间时不提醒", () => {
    expect(shouldSendReminder(input({ enabled: false }))).toBe(false);
    expect(shouldSendReminder(input({ dueCount: 0 }))).toBe(false);
    expect(shouldSendReminder(input({ now: local(2026, 12, 19, 7, 59) }))).toBe(false);
  });

  it("同一天只自动提醒一次，次日可再次提醒", () => {
    expect(
      shouldSendReminder(
        input({ meta: { lastReminderDate: "2026-12-19", snoozedUntil: null } }),
      ),
    ).toBe(false);
    expect(
      shouldSendReminder(
        input({
          now: local(2026, 12, 20, 8),
          meta: { lastReminderDate: "2026-12-19", snoozedUntil: null },
        }),
      ),
    ).toBe(true);
  });

  it("稍后提醒未到期时静默，到期后即使当天已提醒过也补发", () => {
    const snoozedUntil = local(2026, 12, 19, 9, 0);
    expect(
      shouldSendReminder(
        input({
          now: local(2026, 12, 19, 8, 30),
          meta: { lastReminderDate: "2026-12-19", snoozedUntil },
        }),
      ),
    ).toBe(false);
    expect(
      shouldSendReminder(
        input({
          now: local(2026, 12, 19, 9, 0),
          meta: { lastReminderDate: "2026-12-19", snoozedUntil },
        }),
      ),
    ).toBe(true);
  });

  it("自义提醒时间也遵守本地时间与每日一次规则", () => {
    expect(
      shouldSendReminder(
        input({ now: local(2026, 12, 19, 22, 59), reminderTime: "23:00" }),
      ),
    ).toBe(false);
    expect(
      shouldSendReminder(
        input({ now: local(2026, 12, 19, 23, 0), reminderTime: "23:00" }),
      ),
    ).toBe(true);
  });
});
