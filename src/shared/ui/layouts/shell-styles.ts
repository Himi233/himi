/**
 * 持久壳层按需输出的样式表（由 `src/pages/shell-styles/` 以静态文件发出）。
 *
 * 这些样式不经过 Astro CSS 管线：功能关闭时不输出文件、不被任何页面链接；
 * 文件名带内容哈希，可长期缓存。旧 `shared/utils/shell-stylesheets.ts` 仅保留兼容 shim。
 */
import { createHash } from "node:crypto";
import { musicConfig, musicTracks } from "@/crosscutting/content";
import { sidebarPresentation } from "@/crosscutting/site/shell-config";
import { resolveTextureOptions } from "@/crosscutting/site/site-config";
import texturesCss from "./styles/textures.css?raw";

export type ShellStylesheetName = "music-sidebar" | "textures";

export interface ShellStylesheet {
  name: ShellStylesheetName;
  /** `<name>.<hash>`：端点路由的 `[sheet]` 参数。 */
  fileName: string;
  css: string;
}

function hasPlayableMusic(): boolean {
  return (
    musicConfig.enable === true &&
    (musicTracks ?? []).some(
      (track) =>
        track &&
        typeof track.id === "string" &&
        track.id.trim() !== "" &&
        typeof track.title === "string" &&
        track.title.trim() !== "" &&
        typeof track.source === "string" &&
        track.source.trim() !== "",
    )
  );
}

function isMusicSidebarRendered(): boolean {
  return (
    hasPlayableMusic() &&
    sidebarPresentation.enable &&
    sidebarPresentation.components.some((widget) => widget.type === "music" && widget.enable)
  );
}

async function compileMusicSidebarCss(): Promise<string> {
  // 按需加载：没有音乐播放器时不加载 Stylus 与播放器样式源。
  const [{ default: stylus }, { musicSidebarStylus }] = await Promise.all([
    import("stylus"),
    import("../organisms/music/musicSidebarStyles.ts"),
  ]);
  return new Promise<string>((resolve, reject) => {
    stylus.render(musicSidebarStylus, (error: Error | null, css: string) => {
      if (error) reject(error);
      else resolve(css);
    });
  });
}

function toStylesheet(name: ShellStylesheetName, css: string): ShellStylesheet {
  const hash = createHash("sha256").update(css).digest("hex").slice(0, 8);
  return { name, fileName: `${name}.${hash}`, css };
}

let cache: Promise<ShellStylesheet[]> | null = null;

/** 当前配置需要的全部壳层样式表，只编译一次。 */
export function getShellStylesheets(): Promise<ShellStylesheet[]> {
  cache ??= (async () => {
    const sheets: ShellStylesheet[] = [];
    if (isMusicSidebarRendered()) {
      sheets.push(toStylesheet("music-sidebar", await compileMusicSidebarCss()));
    }
    if (resolveTextureOptions().enable) {
      sheets.push(toStylesheet("textures", texturesCss));
    }
    return sheets;
  })();
  return cache;
}

/** 壳层样式表的站内地址；功能关闭时为 `null`。 */
export async function getShellStylesheetHref(name: ShellStylesheetName): Promise<string | null> {
  const sheet = (await getShellStylesheets()).find((candidate) => candidate.name === name);
  return sheet ? `/shell-styles/${sheet.fileName}.css` : null;
}

/** 纹背景样式地址（同步版本，供页面 head 预加载使用）。 */
export function getTextureStylesheetHref(): string | null {
  if (!resolveTextureOptions().enable) return null;
  const hash = createHash("sha256").update(texturesCss).digest("hex").slice(0, 8);
  return `/shell-styles/textures.${hash}.css`;
}
