import type { Locale } from "@/crosscutting/i18n";
import { translate } from "@/crosscutting/i18n";
import { siteUrl } from "./url";

export interface SiteNavLink {
  readonly name: string;
  /** 站内路径保留配置原值，由消费方用 siteUrl 补 base。 */
  readonly url: string;
  readonly icon?: string;
  readonly pageKey?: string;
  readonly external?: boolean;
  readonly children?: readonly SiteNavLink[];
}

/**
 * 站点主导航的唯一来源。顺序与旧站一致：首页 / 文章 / 工具 / 关于。
 * `/tools/` 是工具页唯一主路由；不包含已下线的 /projects/、/skills/。
 * 内容仓当前不提供 navBar 覆盖，因此这里就是全部默认结构。
 */
export function resolveSiteNavigation(locale: Locale): SiteNavLink[] {
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  return [
    {
      name: t("nav.home"),
      url: siteUrl("/"),
      icon: "material-symbols:home-outline-rounded",
      pageKey: "home",
    },
    {
      name: t("nav.articles"),
      url: siteUrl("/archive/"),
      icon: "material-symbols:archive-outline-rounded",
      pageKey: "archive",
    },
    {
      name: t("nav.tools"),
      url: siteUrl("/tools/"),
      icon: "material-symbols:deployed-code-outline-rounded",
      pageKey: "projects",
    },
    {
      name: t("nav.about"),
      url: siteUrl("/about/"),
      icon: "material-symbols:info-outline-rounded",
      pageKey: "about",
    },
  ];
}
