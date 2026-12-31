import { describe, expect, it } from "vitest";
import { translate } from "@/crosscutting/i18n";
import { resolveSiteNavigation } from "@/crosscutting/site/navigation";
import { resolveSitePageKey } from "@/crosscutting/site/route-key";

describe("site navigation", () => {
  it("maps the four public routes to stable page keys", () => {
    expect(resolveSitePageKey("/")).toBe("home");
    expect(resolveSitePageKey("/archive")).toBe("archive");
    expect(resolveSitePageKey("/archive/")).toBe("archive");
    expect(resolveSitePageKey("/tools/")).toBe("projects");
    expect(resolveSitePageKey("/about/")).toBe("about");
    expect(resolveSitePageKey("/projects/")).toBe("");
  });

  for (const locale of ["zh-CN", "en"] as const) {
    it(`builds localized navigation for ${locale}`, () => {
      const links = resolveSiteNavigation(locale);
      expect(links.map((link) => link.url)).toEqual(["/", "/archive/", "/tools/", "/about/"]);
      expect(links.map((link) => link.pageKey)).toEqual(["home", "archive", "projects", "about"]);
      expect(links.map((link) => link.name)).toEqual([
        translate(locale, "nav.home"),
        translate(locale, "nav.articles"),
        translate(locale, "nav.tools"),
        translate(locale, "nav.about"),
      ]);
      expect(links.some((link) => link.url.includes("/projects/") || link.url.includes("/skills/"))).toBe(false);
    });
  }
});
