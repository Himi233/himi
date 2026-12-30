import footerJson from "@/generated/content/config/footer.json";
import musicConfigJson from "@/generated/content/config/music.json";
import profileJson from "@/generated/content/config/profile.json";
import projectsConfigJson from "@/generated/content/config/projects.json";
import siteJson from "@/generated/content/config/site.json";
import skillsConfigJson from "@/generated/content/config/skills.json";
import animeJson from "@/generated/content/data/anime.json";
import compassJson from "@/generated/content/data/compass.json";
import devicesJson from "@/generated/content/data/devices.json";
import friendsJson from "@/generated/content/data/friends.json";
import gamesJson from "@/generated/content/data/games.json";
import musicJson from "@/generated/content/data/music.json";
import projectsJson from "@/generated/content/data/projects.json";
import skillsJson from "@/generated/content/data/skills.json";
import timelineJson from "@/generated/content/data/timeline.json";
import documentsJson from "@/generated/content/documents.json";
import manifestJson from "@/generated/content/manifest.json";
import type {
  ContentManifest,
  FooterConfig,
  LooseContentRecord,
  MusicConfig,
  MusicTrack,
  ProfileConfig,
  ProjectItem,
  ProjectsConfig,
  SiteConfig,
  SkillItem,
  SkillsConfig,
  TimelineItem,
} from "./types";

/**
 * 静态内容访问入口（Node 服务端/构建期使用，来自 himi-content 物化产物）。
 * 内容只经 `pnpm content:sync` 刷新；不要手改 `src/generated/content` 或 `public` 下的物化文件。
 * 业务页面在后续模块实现；这里只提供已校验的数据与配置，不含任何页面逻辑。
 */
export const siteConfig: SiteConfig = siteJson;
export const profileConfig: ProfileConfig = profileJson;
export const projectsConfig: ProjectsConfig = projectsConfigJson;
export const skillsConfig: SkillsConfig = skillsConfigJson;
export const musicConfig: MusicConfig = musicConfigJson;
export const footerConfig: FooterConfig = footerJson;
export const skillsData: readonly SkillItem[] = skillsJson;
export const projectsData: readonly ProjectItem[] = projectsJson;
export const musicTracks: readonly MusicTrack[] = musicJson;
export const timelineData: readonly TimelineItem[] = timelineJson;
export const animeData: readonly LooseContentRecord[] = animeJson;
export const compassData: readonly LooseContentRecord[] = compassJson;
export const devicesData: readonly LooseContentRecord[] = devicesJson;
export const friendsData: readonly LooseContentRecord[] = friendsJson;
export const gamesData: readonly LooseContentRecord[] = gamesJson;
export const documents: Readonly<Record<string, string>> = documentsJson;
export const contentManifest: ContentManifest = manifestJson;

/** 读取 content/ 下的 Markdown 文档原文；未找到返回 undefined。 */
export function getDocument(relativePath: string): string | undefined {
  return Object.hasOwn(documents, relativePath) ? documents[relativePath] : undefined;
}

/** 关于页正文（同步校验保证 `spec/about.md` 存在）。 */
export function getAboutDocument(): string {
  const document = getDocument("spec/about.md");
  if (document === undefined) throw new Error("Content missing: spec/about.md (run content:sync)");
  return document;
}

export { resolveContentAssetUrl, resolveDocumentAssetUrl } from "./assets";
export { renderDocumentMarkdown } from "./markdown";
export type * from "./types";
