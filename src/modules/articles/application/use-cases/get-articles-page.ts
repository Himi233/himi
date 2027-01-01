import { type Locale, translate } from "@/crosscutting/i18n";
import type { ArticleSummary } from "../../domain/types";

export interface ArticlesPageData {
  readonly title: string;
  readonly description: string;
  readonly countLabel: string;
  readonly emptyTitle: string;
  readonly emptyDescription: string;
  readonly items: readonly ArticleSummary[];
}

/**
 * 文章列表用例。
 * PRD DATA-06 / PUB-04：文章以 himi-api 为唯一动态主数据源，当前尚无文章接口（模块 7），
 * 因此这里返回空列表并在页面显示空态，不读取静态历史文章、不提供假数据。
 */
export function createGetArticlesPage() {
  return (locale: Locale): ArticlesPageData => ({
    title: translate(locale, "articles.title"),
    description: translate(locale, "articles.description"),
    countLabel: translate(locale, "postsCount"),
    emptyTitle: translate(locale, "articles.empty.title"),
    emptyDescription: translate(locale, "articles.empty.description"),
    items: [],
  });
}

export type GetArticlesPage = ReturnType<typeof createGetArticlesPage>;
