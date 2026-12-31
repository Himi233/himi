import { describe, expect, it } from "vitest";
import { buildStaticImageSet, type StaticImageEntry, toStaticImageKey } from "../../src/shared/ui/media/static-images";

const entry: StaticImageEntry = {
  width: 2048,
  height: 1289,
  webp: [
    { width: 1280, height: 806, url: "/media/images/banner/desktop/1-1280w.aaaa1111.webp" },
    { width: 1920, height: 1208, url: "/media/images/banner/desktop/1-1920w.bbbb2222.webp" },
  ],
  avif: [
    { width: 1280, height: 806, url: "/media/images/banner/desktop/1-1280w.cccc3333.avif" },
    { width: 1920, height: 1208, url: "/media/images/banner/desktop/1-1920w.dddd4444.avif" },
  ],
};

describe("static images (H2)", () => {
  it("normalizes only src-relative assets/images paths", () => {
    expect(toStaticImageKey("assets/images/banner/desktop/1.webp")).toBe("assets/images/banner/desktop/1.webp");
    expect(toStaticImageKey("./assets/images/himi-avatar.webp")).toBe("assets/images/himi-avatar.webp");
    expect(toStaticImageKey("/assets/images/music/cl.webp")).toBe("assets/images/music/cl.webp");
    expect(toStaticImageKey("/content/spec/about-illustration.webp")).toBeNull();
    expect(toStaticImageKey("https://example.com/a.webp")).toBeNull();
  });

  it("builds srcset only from the requested widths and never points to /_image", () => {
    const set = buildStaticImageSet(entry, [1280]);
    expect(set).not.toBeNull();
    expect(set?.fallback).toBe("/media/images/banner/desktop/1-1280w.aaaa1111.webp");
    expect(set?.webpSrcset).toBe("/media/images/banner/desktop/1-1280w.aaaa1111.webp 1280w");
    expect(set?.avifSrcset).toBe("/media/images/banner/desktop/1-1280w.cccc3333.avif 1280w");
    expect(set?.width).toBe(2048);
    expect(set?.height).toBe(1289);
    for (const candidate of [...(set?.webp ?? []), ...(set?.avif ?? [])]) {
      expect(candidate.url.startsWith("/media/images/")).toBe(true);
      expect(candidate.url).not.toContain("/_image");
    }
  });

  it("returns null when no requested width exists", () => {
    expect(buildStaticImageSet(entry, [640])).toBeNull();
  });
});
