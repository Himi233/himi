const SELECTOR = "[data-last-updated-notice]";
const BOUND_DATA_KEY = "lastUpdatedNoticeBound";
const DAY_MS = 86_400_000;

function toUtcDayStart(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/** 两个日期之间相隔的 UTC 日历天数；未来日期返回负数。 */
export function differenceInUtcCalendarDays(date: Date, reference: Date = new Date()): number {
  return (toUtcDayStart(reference) - toUtcDayStart(date)) / DAY_MS;
}

/** 将用户配置的显示阈值收敛为非负整数。 */
export function normalizeMinimumAgeDays(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

export interface LastUpdatedNoticeState {
  days: number;
  visible: boolean;
}

/** 解析最后更新提示的天数与阈值显隐状态。 */
export function resolveLastUpdatedNoticeState(
  date: Date,
  minimumAgeDays: number,
  reference: Date = new Date(),
): LastUpdatedNoticeState {
  const days = differenceInUtcCalendarDays(date, reference);
  return {
    days: Math.max(0, days),
    visible: days >= normalizeMinimumAgeDays(minimumAgeDays),
  };
}

export function updateLastUpdatedNotices(root: ParentNode = document, reference: Date = new Date()): void {
  for (const notice of root.querySelectorAll<HTMLElement>(SELECTOR)) {
    const date = new Date(notice.dataset.lastUpdatedDate ?? "");
    const minimumAgeDays = Number(notice.dataset.minimumAgeDays);
    if (!Number.isFinite(date.getTime())) {
      notice.hidden = true;
      continue;
    }

    const state = resolveLastUpdatedNoticeState(date, minimumAgeDays, reference);
    const days = notice.querySelector<HTMLElement>("[data-last-updated-days]");
    if (days) days.textContent = String(state.days);
    notice.hidden = !state.visible;
  }
}

export function initLastUpdatedNotices(): void {
  updateLastUpdatedNotices();
  if (document.documentElement.dataset[BOUND_DATA_KEY] === "true") return;

  document.documentElement.dataset[BOUND_DATA_KEY] = "true";
  document.addEventListener("swup:content:replace", () => {
    updateLastUpdatedNotices();
  });
}
