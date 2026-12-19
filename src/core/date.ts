const MS_PER_DAY = 86_400_000;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** 返回该时刻所在本地日期的 00:00:00.000。 */
export function startOfLocalDay(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** 按本地日历增加天数（跨夏令时也保持为本地同一钟点）。 */
export function addLocalDays(timestamp: number, days: number): number {
  const date = new Date(timestamp);
  date.setDate(date.getDate() + days);
  return date.getTime();
}

/** 本地日期字符串，格式 YYYY-MM-DD。 */
export function dateKey(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** 面向界面的本地日期时间，格式 YYYY-MM-DD HH:mm。 */
export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  return `${dateKey(timestamp)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function isDateKey(value: unknown): value is string {
  return typeof value === "string" && DATE_KEY_PATTERN.test(value);
}

export function isValidReminderTime(value: unknown): value is string {
  return typeof value === "string" && TIME_PATTERN.test(value);
}

/**
 * 把“本地日历日”映射成连续整数，用它求差可避免夏令时导致的 23/25 小时误差。
 */
function localDayNumber(timestamp: number): number {
  const date = new Date(timestamp);
  return Math.round(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY,
  );
}

/** to 的本地日期比 from 晚多少个日历日。 */
export function calendarDayDiff(from: number, to: number): number {
  return localDayNumber(to) - localDayNumber(from);
}

/**
 * 以 now 所在的本地日期为第 0 天，安排 days 天后的复习日期（当天本地零点）。
 */
export function dueDateFor(now: number, days: number): number {
  return startOfLocalDay(addLocalDays(startOfLocalDay(now), days));
}

/** 相对 now 的逾期日历天数；未逾期返回 0。 */
export function getOverdueDays(nextReviewAt: number, now: number): number {
  return Math.max(0, calendarDayDiff(nextReviewAt, now));
}

/** now 当天的提醒时刻（本地时间）；非法时间回退到 08:00。 */
export function reminderTimeOnDay(now: number, reminderTime: string): number {
  const match = TIME_PATTERN.exec(reminderTime);
  const hours = match ? Number(match[1]) : 8;
  const minutes = match ? Number(match[2]) : 0;
  const date = new Date(now);
  date.setHours(hours, minutes, 0, 0);
  return date.getTime();
}

/** 将日期零点格式化成“天”间隔的展示文本。 */
export function formatDays(days: number): string {
  return days === 1 ? "1 天" : `${days} 天`;
}
