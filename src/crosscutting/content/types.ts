/** 静态内容模型（由 himi-content 经 `pnpm content:sync` 物化；只读，不手改生成物）。 */

export interface FaviconLink {
  readonly src: string;
  readonly sizes: string;
  readonly type?: string;
  readonly rel?: string;
}

export interface HomeText {
  readonly title: string;
  readonly subtitle: readonly string[];
}

export interface SiteBanner {
  /** 首页 Banner 背景图（内容仓相对路径，如 `assets/images/banner/desktop/1.webp`）；可选。 */
  readonly images?: SiteBannerImages;
  readonly homeText?: HomeText;
}

export interface SiteBannerImages {
  readonly desktop?: string;
  readonly mobile?: string;
}

export interface SiteConfig {
  readonly site: string;
  readonly base: string;
  readonly title: string;
  readonly filingTitle: string;
  readonly subtitle: string;
  readonly lang: string;
  readonly themeColor: { readonly hue: number };
  readonly ogImage?: string;
  readonly favicon: readonly FaviconLink[];
  readonly banner?: SiteBanner;
}

export interface ProfileLink {
  readonly name: string;
  readonly icon?: string;
  readonly url: string;
}

export interface ProfileConfig {
  readonly avatar: string;
  readonly name: string;
  readonly bio: string;
  readonly links: readonly ProfileLink[];
}

export interface CategoryConfig {
  readonly key: string;
  readonly label: string;
  readonly icon?: string;
}

export interface ProjectsConfig {
  readonly categories: readonly CategoryConfig[];
}

export interface SkillsConfig {
  readonly categories: readonly CategoryConfig[];
}

export interface MusicConfig {
  readonly enable: boolean;
  /** 目前仅支持 "local"（由同步校验保证）。 */
  readonly provider: string;
}

export interface FooterConfig {
  readonly html: string;
}

export interface SkillItem {
  readonly name: string;
  readonly description: string;
  readonly icon: string;
  readonly category: string;
  readonly level?: string;
}

export interface ProjectItem {
  readonly key: string;
  readonly title: string;
  readonly summary: string;
  readonly category: string;
  readonly phase: string;
  readonly technologies: readonly string[];
  readonly icon?: string;
  readonly featured?: boolean;
  readonly website?: string;
  readonly year?: string;
}

export interface MusicTrack {
  readonly id: string;
  readonly title: string;
  readonly artist?: string;
  readonly cover?: string;
  readonly source: string;
  readonly duration?: number;
}

export interface TimelineLink {
  readonly label: string;
  readonly url: string;
  readonly icon?: string;
}

export interface TimelineItem {
  readonly title: string;
  readonly date: string;
  readonly category: string;
  readonly subtitle?: string;
  readonly description: string;
  readonly highlights?: readonly string[];
  readonly tags?: readonly string[];
  readonly links?: readonly TimelineLink[];
  readonly icon?: string;
  readonly featured?: boolean;
}

/** 暂未实现的页面数据集（anime/compass/devices/friends/games）：类型由对应业务模块落地时补充。 */
export type LooseContentRecord = Readonly<Record<string, unknown>>;

export interface ContentCounts {
  readonly documents: number;
  readonly skills: number;
  readonly projects: number;
  readonly music: number;
  readonly timeline: number;
  readonly anime: number;
  readonly compass: number;
  readonly devices: number;
  readonly friends: number;
  readonly games: number;
}

export interface ContentManifest {
  readonly schemaVersion: number;
  readonly source: string;
  readonly sourceDigest: string;
  readonly counts: ContentCounts;
  readonly configFiles: readonly string[];
  readonly dataFiles: readonly string[];
  readonly publicFiles: readonly string[];
}
