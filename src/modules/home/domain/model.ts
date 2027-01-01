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

/** 首页内容模型：与 himi-content 物化结构解耦，由基础设施映射。 */
export interface HomeContent {
  readonly banner: HomeBanner;
  readonly profile: HomeProfile;
}
