import { sidebarPresentation } from "@/crosscutting/site/shell-config";
import { getArticlesPageData } from "./service";

/** `src/pages/widget-data/[name].json.ts` 的 `name` 参数。 */
export const CALENDAR_DATA_NAME = "calendar";

/** 侧栏里是否有启用的日历 widget；关闭时不输出数据文件。 */
export function isCalendarWidgetEnabled(): boolean {
  return (
    sidebarPresentation.enable &&
    sidebarPresentation.components.some((widget) => widget.type === "calendar" && widget.enable)
  );
}

export interface CalendarPost {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  /** 发布日 dateKey（YYYY-MM-DD，与 dateMap 键一致） */
  readonly date: string;
}

export interface CalendarData {
  /** dateKey → 当日文章（按发布时间倒序） */
  readonly postsByDate: Record<string, CalendarPost[]>;
  /** 有文章月份列表（升序 YYYY-MM） */
  readonly activeMonths: string[];
}

let cache: CalendarData | null = null;

/**
 * 日历取数：聚合文章摘要的发布日。
 * 文章接口尚未建立，当前 ArticlesPageData.items 恒为空，因此输出空数据；
 * 接入 himi-api 后在此按 publishedAt 聚合，前端契约不变。
 */
export async function getCalendarData(): Promise<CalendarData> {
  if (cache !== null) return cache;
  const { items } = getArticlesPageData("zh-CN");
  const postsByDate: Record<string, CalendarPost[]> = {};
  const activeMonths = new Set<string>();

  for (const item of items) {
    const date = item.publishedAt?.slice(0, 10);
    if (date === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const post: CalendarPost = {
      id: item.slug,
      title: item.title,
      url: `/posts/${encodeURIComponent(item.slug)}/`,
      date,
    };
    const sameDay = postsByDate[date] ?? [];
    sameDay.push(post);
    postsByDate[date] = sameDay;
    activeMonths.add(date.slice(0, 7));
  }

  cache = { postsByDate, activeMonths: [...activeMonths].sort() };
  return cache;
}
