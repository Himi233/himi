import { type Locale, translate } from "@/crosscutting/i18n";

/** 骨架期首页占位数据；业务开发阶段由站点/内容模块的应用服务替换。 */
export interface SiteOverview {
  readonly title: string;
  readonly subtitle: string;
  readonly badge: string;
  readonly description: string;
  readonly notice: string;
}

export function getSiteOverview(locale: Locale): SiteOverview {
  return {
    title: translate(locale, "site.title"),
    subtitle: translate(locale, "site.subtitle"),
    badge: translate(locale, "home.badge"),
    description: translate(locale, "home.description"),
    notice: translate(locale, "home.notice"),
  };
}
