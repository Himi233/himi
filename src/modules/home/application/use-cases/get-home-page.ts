import { type Locale, translate } from "@/crosscutting/i18n";
import type { IHomeContentSource } from "../ports";

export interface HomePageData {
  readonly banner: import("../../domain/model").HomeBanner;
  readonly profile: import("../../domain/model").HomeProfile;
  readonly latestArticlesHeading: string;
  readonly emptyTitle: string;
  readonly emptyDescription: string;
}

export interface GetHomePageDependencies {
  readonly homeContentSource: IHomeContentSource;
}

/** 首页用例：读取通过端口注入的首页内容，并附加本地化文案。 */
export function createGetHomePage({ homeContentSource }: GetHomePageDependencies) {
  return (locale: Locale): HomePageData => {
    const content = homeContentSource.load();
    return {
      banner: content.banner,
      profile: content.profile,
      latestArticlesHeading: translate(locale, "home.latestArticles"),
      emptyTitle: translate(locale, "articles.empty.title"),
      emptyDescription: translate(locale, "articles.empty.description"),
    };
  };
}

export type GetHomePage = ReturnType<typeof createGetHomePage>;
