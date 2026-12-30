import MarkdownIt from "markdown-it";
import { resolveDocumentAssetUrl } from "./assets";

const markdown = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: false,
});

markdown.renderer.rules.image = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  if (token === undefined) return "";
  const documentPath = (env as { documentPath?: string }).documentPath ?? "";
  const source = token.attrGet("src") ?? "";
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
    const href = token.attrGet("href") ?? "";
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
  return markdown.render(source, { documentPath });
}
