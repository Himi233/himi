/** 文章摘要（文章主数据源为 himi-api；当前阶段仅提供空态列表模型）。 */
export interface ArticleSummary {
  readonly slug: string;
  readonly title: string;
  readonly summary?: string;
  readonly publishedAt?: string;
  readonly tags?: readonly string[];
}

/** 静态日历数据文件名（`widget-data/calendar.json`）。 */
export const CALENDAR_DATA_NAME = "calendar" as const;
