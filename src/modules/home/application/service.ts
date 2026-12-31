import { profileConfig, resolveContentAssetUrl, siteConfig } from "@/crosscutting/content";
import { type Locale, translate } from "@/crosscutting/i18n";

export interface HomeLink {
  readonly name: string;
  readonly url: string;
  readonly icon?: string;
}

export interface HomeBanner {
  readonly title: string;
  readonly lines: readonly string[];
  readonly desktopUrl?: string;
  readonly mobileUrl?: string;
}

export interface HomeProfile {
  readonly name: string;
  readonly bio: string;
  readonly avatarUrl: string;
  readonly links: readonly HomeLink[];
}

export interface HomePageData {
  readonly banner: HomeBanner;
  readonly profile: HomeProfile;
  readonly latestArticlesHeading: string;
  readonly emptyTitle: string;
  readonly emptyDescription: string;
}

/** 首页数据装配：Banner 文案/图片、站长简介与链接均来自 himi-content 物化数据。 */
export function getHomePageData(locale: Locale): HomePageData {
  const homeText = siteConfig.banner?.homeText;
  const images = siteConfig.banner?.images;
  const desktopUrl = images?.desktop === undefined ? undefined : resolveContentAssetUrl(images.desktop);
  const mobileUrl = images?.mobile === undefined ? undefined : resolveContentAssetUrl(images.mobile);

  return {
    banner: {
      title: homeText?.title ?? siteConfig.title,
      lines: homeText?.subtitle ?? [siteConfig.subtitle],
      ...(desktopUrl === undefined ? {} : { desktopUrl }),
      ...(mobileUrl === undefined ? {} : { mobileUrl }),
    },
    profile: {
      name: profileConfig.name,
      bio: profileConfig.bio,
      avatarUrl: resolveContentAssetUrl(profileConfig.avatar),
      links: profileConfig.links.map((link) => ({
        name: link.name,
        url: link.url,
        ...(link.icon === undefined ? {} : { icon: link.icon }),
      })),
    },
    latestArticlesHeading: translate(locale, "home.latestArticles"),
    emptyTitle: translate(locale, "articles.empty.title"),
    emptyDescription: translate(locale, "articles.empty.description"),
  };
}
