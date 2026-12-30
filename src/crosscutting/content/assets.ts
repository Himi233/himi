import { posix } from "node:path";

/**
 * 静态资源 URL 解析规则（与 `scripts/content/sync.mjs` 的物化映射对应）：
 * - `himi-content/assets/**` 物化到 `public/assets/**` → `/assets/...`
 * - `himi-content/public/**` 原样物化到 `public/**` → `/...`
 * - `himi-content/content/**` 的非 Markdown 文件物化到 `public/content/**` → `/content/...`
 */
function isAbsoluteOrExternal(ref: string): boolean {
  return (
    ref.startsWith("/") ||
    ref.startsWith("#") ||
    ref.startsWith("data:") ||
    /^[a-z][a-z0-9+.-]*:/i.test(ref) ||
    ref.startsWith("//")
  );
}

/** 解析 `assets/...` 等相对内容仓路径为站点 URL；绝对/外链 URL 原样返回。 */
export function resolveContentAssetUrl(ref: string): string {
  const trimmed = ref.trim();
  if (trimmed === "") return "";
  if (isAbsoluteOrExternal(trimmed)) return trimmed;
  return `/${trimmed.replace(/^\.\//, "")}`;
}

/** 解析 Markdown 文档中的相对资源引用（如 about.md 的 `./about-illustration.webp`）。 */
export function resolveDocumentAssetUrl(documentPath: string, ref: string): string {
  const trimmed = ref.trim();
  if (trimmed === "") return "";
  if (isAbsoluteOrExternal(trimmed)) return trimmed;
  if (trimmed.startsWith("assets/")) return `/${trimmed}`;
  const target = posix.normalize(posix.join(posix.dirname(documentPath), trimmed));
  if (target.startsWith("..")) return "";
  return `/content/${target}`;
}
