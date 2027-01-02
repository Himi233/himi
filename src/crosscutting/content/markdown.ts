import MarkdownIt from "markdown-it";
import { resolveDocumentAssetUrl } from "./assets";

const markdown = new MarkdownIt({
  html: false,
  linkify: false,
  typographer: false,
});

interface MarkdownEnv {
  documentPath?: string;
  headingSlugCounts?: Map<string, number>;
}

function slugifyHeading(text: string): string {
  const slug = text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]+/gu, "")
    .replace(/\s+/g, "-");
  return slug || "section";
}

markdown.renderer.rules.heading_open = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  const inline = tokens[idx + 1];
  if (token !== undefined && inline?.type === "inline") {
    const state = env as MarkdownEnv;
    let counts = state.headingSlugCounts;
    if (counts === undefined) {
      counts = new Map<string, number>();
      state.headingSlugCounts = counts;
    }
    const base = slugifyHeading(self.renderInlineAsText(inline.children ?? [], options, env));
    const occurrence = counts.get(base) ?? 0;
    counts.set(base, occurrence + 1);
    token.attrSet("id", occurrence === 0 ? base : `${base}-${occurrence}`);
  }
  return self.renderToken(tokens, idx, options);
};

markdown.renderer.rules.heading_close = (tokens, idx, options, _env, self) => {
  const id = tokens[idx - 2]?.attrGet("id") ?? "";
  const anchor = `<a class="anchor" href="#${id}"><span class="anchor-icon" data-pagefind-ignore="">#</span></a>`;
  return anchor + self.renderToken(tokens, idx, options);
};

markdown.renderer.rules.image = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  if (token === undefined) return "";
  const documentPath = (env as { documentPath?: string }).documentPath ?? "";
  const source = String(token.attrGet("src") ?? "");
  const resolved = resolveDocumentAssetUrl(documentPath, source);
  if (resolved !== "") token.attrSet("src", resolved);
  const alt = self.renderInlineAsText(token.children ?? [], options, env);
  token.attrSet("alt", alt);
  token.attrSet("loading", "lazy");
  token.attrSet("decoding", "async");
  return self.renderToken(tokens, idx, options);
};

markdown.renderer.rules.link_open = (tokens, idx, options, _env, self) => {
  const token = tokens[idx];
  if (token !== undefined) {
    const href = String(token.attrGet("href") ?? "");
    if (/^https?:\/\//i.test(href)) {
      token.attrSet("target", "_blank");
      token.attrSet("rel", "noopener noreferrer");
    }
  }
  return self.renderToken(tokens, idx, options);
};

/**
 * 渲染 `himi-content/content/**.md` 文档（服务端/构建期）：
 * - 禁用原始 HTML，避免内容仓文档注入脚本；
 * - 相对图片路径经 `resolveDocumentAssetUrl` 改写为 `public/` 下的站点 URL；
 * - 外链补 `target="_blank" rel="noopener noreferrer"`。
 */
export function renderDocumentMarkdown(documentPath: string, source: string): string {
  return markdown.render(source, { documentPath, headingSlugCounts: new Map<string, number>() });
}
