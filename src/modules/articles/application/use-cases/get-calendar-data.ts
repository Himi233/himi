import type { GetArticlesPage } from "./get-articles-page";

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

export interface GetCalendarDataDependencies {
  readonly getArticlesPage: GetArticlesPage;
}

/** 日历取数用例：每次调用由文章列表结果即时聚合，不保留模块级缓存。 */
export function createGetCalendarData({ getArticlesPage }: GetCalendarDataDependencies) {
  return async (): Promise<CalendarData> => {
    const { items } = getArticlesPage("zh-CN");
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

    return { postsByDate, activeMonths: [...activeMonths].sort() };
  };
}

export type GetCalendarData = ReturnType<typeof createGetCalendarData>;
