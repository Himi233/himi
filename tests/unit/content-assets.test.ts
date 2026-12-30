import { describe, expect, it } from "vitest";
import { resolveContentAssetUrl, resolveDocumentAssetUrl } from "@/crosscutting/content";

describe("content asset URL resolution", () => {
  it("maps assets/... to the public /assets prefix and keeps absolute URLs", () => {
    expect(resolveContentAssetUrl("assets/images/music/dazbee.webp")).toBe("/assets/images/music/dazbee.webp");
    expect(resolveContentAssetUrl("assets/images/og/og-cover.webp")).toBe("/assets/images/og/og-cover.webp");
    expect(resolveContentAssetUrl("/assets/music/url/dazbee.mp3")).toBe("/assets/music/url/dazbee.mp3");
    expect(resolveContentAssetUrl("https://cdn.example.test/a.webp")).toBe("https://cdn.example.test/a.webp");
    expect(resolveContentAssetUrl("")).toBe("");
  });

  it("resolves document-relative images into /content/... and rejects path escapes", () => {
    expect(resolveDocumentAssetUrl("spec/about.md", "./about-illustration.webp")).toBe(
      "/content/spec/about-illustration.webp",
    );
    expect(resolveDocumentAssetUrl("spec/about.md", "assets/images/a.webp")).toBe("/assets/images/a.webp");
    expect(resolveDocumentAssetUrl("spec/about.md", "/favicon/favicon.ico")).toBe("/favicon/favicon.ico");
    expect(resolveDocumentAssetUrl("spec/about.md", "../../secret.txt")).toBe("");
  });
});
