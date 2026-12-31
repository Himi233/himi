import { describe, expect, it } from "vitest";
import { renderDocumentMarkdown } from "@/crosscutting/content";

describe("renderDocumentMarkdown", () => {
  it("rewrites relative image paths and adds lazy decoding attributes", () => {
    const html = renderDocumentMarkdown(
      "spec/about.md",
      "![插画](./about-illustration.webp)\n\n![外链](https://example.com/a.png)",
    );
    expect(html).toContain('src="/content/spec/about-illustration.webp"');
    expect(html).toContain('alt="插画"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).toContain('src="https://example.com/a.png"');
  });

  it("hardens external links and leaves internal links untouched", () => {
    const html = renderDocumentMarkdown("spec/about.md", "[站点](https://himi.net.cn/) and [关于](/about/)");
    expect(html).toMatch(/<a href="https:\/\/himi\.net\.cn\/"[^>]*target="_blank"/);
    expect(html).toMatch(/<a href="https:\/\/himi\.net\.cn\/"[^>]*rel="noopener noreferrer"/);
    expect(html).toContain('<a href="/about/">关于</a>');
  });

  it("escapes raw HTML instead of rendering it", () => {
    const html = renderDocumentMarkdown("spec/about.md", "<script>alert(1)</script>");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("adds stable heading ids and hidden anchors without linkifying technical names", () => {
    const html = renderDocumentMarkdown(
      "spec/about.md",
      "# Himi\n\n## 工具\n\n## 工具\n\n.NET / ASP.NET Core / EF Core",
    );
    expect(html).toContain('<h1 id="himi">Himi<a class="anchor" href="#himi">');
    expect(html).toContain('<h2 id="工具">工具<a class="anchor" href="#工具">');
    expect(html).toContain('<h2 id="工具-1">工具<a class="anchor" href="#工具-1">');
    expect(html).toContain("ASP.NET Core");
    expect(html).not.toContain('<a href="http://asp.net"');
  });
});
