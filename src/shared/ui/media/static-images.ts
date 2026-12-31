/**
 * 构建期静态化图片的运行时查询。
 *
 * 构建前由 `scripts/images/build-static-images.mjs` 预生成多宽度 WebP/AVIF 到
 * `public/media/images/**`，并写出 `src/generated/images/manifest.ts`。这里只做查询
 * 与 srcset 拼接，运行时不再调用 `getImage()`，因此不会产生 `/_image` 请求。
 */
import generatedManifest from "../../../generated/images/manifest";

export interface StaticImageCandidate {
  width: number;
  height: number;
  url: string;
}

export interface StaticImageEntry {
  width: number;
  height: number;
  webp: StaticImageCandidate[];
  avif: StaticImageCandidate[];
}

export interface StaticImageManifest {
  version: number;
  images: Record<string, StaticImageEntry>;
}

export interface StaticImageSet {
  /** 原始尺寸。 */
  width: number;
  height: number;
  /** 过滤后的候选（按宽度升序）。 */
  webp: StaticImageCandidate[];
  avif: StaticImageCandidate[];
  /** 最大 WebP 候选，作为 `<img>` 的回退地址。 */
  fallback: string;
  webpSrcset: string;
  avifSrcset: string;
}

const manifest: StaticImageManifest = generatedManifest;
const entries: Record<string, StaticImageEntry> = manifest.images ?? {};

/**
 * 把配置里的逻辑图片路径归一化为 manifest key（相对 `src/` 的 `assets/images/...`）。
 * 其余形式（绝对 URL、`/content/...`、占位图等）返回 null，由调用方走原有回退。
 */
export function toStaticImageKey(src: string): string | null {
  const normalized = src.trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
  return normalized.startsWith("assets/images/") ? normalized : null;
}

function toSrcset(candidates: StaticImageCandidate[]): string {
  return candidates.map((candidate) => `${candidate.url} ${candidate.width}w`).join(", ");
}

/**
 * 从单个 manifest 条目组装候选集；`widths` 给出时只保留其中档位（与构建档位取交集）。
 * 没有可用 WebP 候选时返回 null。
 */
export function buildStaticImageSet(entry: StaticImageEntry, widths?: number[]): StaticImageSet | null {
  const pick = (list: StaticImageCandidate[]) =>
    widths ? list.filter((candidate) => widths.includes(candidate.width)) : list;
  const webp = pick(entry.webp);
  const avif = pick(entry.avif);
  if (!webp.length) return null;
  return {
    width: entry.width,
    height: entry.height,
    webp,
    avif,
    fallback: webp[webp.length - 1]?.url ?? entry.webp[entry.webp.length - 1]?.url ?? "",
    webpSrcset: toSrcset(webp),
    avifSrcset: toSrcset(avif),
  };
}

/**
 * 查询某张静态化图片的候选集；`widths` 给出时只保留其中的档位。
 * 未命中 manifest（未预生成或非本地图片）时返回 null。
 */
export function getStaticImageSet(src: string, widths?: number[]): StaticImageSet | null {
  const key = toStaticImageKey(src);
  if (!key) return null;
  const entry = entries[key];
  return entry ? buildStaticImageSet(entry, widths) : null;
}
