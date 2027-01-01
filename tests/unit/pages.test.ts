import { describe, expect, it } from "vitest";
import {
  profileConfig,
  projectsConfig,
  projectsData,
  siteConfig,
  skillsConfig,
  skillsData,
} from "@/crosscutting/content";
import { createAboutModule } from "@/modules/about";
import { groupSkills } from "@/modules/about/domain/skills";
import { createArticlesModule } from "@/modules/articles";
import { createHomeModule } from "@/modules/home";
import { createToolsModule } from "@/modules/tools";

describe("public content pages data", () => {
  it("home exposes banner images, profile links and a localized heading", () => {
    const home = createHomeModule();
    const zh = home.getHomePage("zh-CN");
    const en = home.getHomePage("en");
    expect(zh.banner.title).toBe(siteConfig.banner?.homeText?.title ?? siteConfig.title);
    expect(zh.banner.desktopUrl).toBe("/assets/images/banner/desktop/1.webp");
    expect(zh.banner.mobileUrl).toBe("/assets/images/banner/mobile/1.webp");
    expect(zh.profile.name).toBe(profileConfig.name);
    expect(zh.profile.avatarUrl.startsWith("/")).toBe(true);
    expect(zh.profile.links.length).toBe(profileConfig.links.length);
    expect(zh.latestArticlesHeading).toBe("最新文章");
    expect(en.latestArticlesHeading).toBe("Latest articles");
  });

  it("articles stay empty (no fake data) and localize copy", () => {
    const articles = createArticlesModule();
    const zh = articles.getArticlesPage("zh-CN");
    const en = articles.getArticlesPage("en");
    expect(zh.items).toEqual([]);
    expect(en.items).toEqual([]);
    expect(zh.title).toBe("文章");
    expect(en.title).toBe("Articles");
    expect(zh.emptyTitle).not.toBe(en.emptyTitle);
  });

  it("tools maps himi-content projects and categories", () => {
    const tools = createToolsModule();
    const zh = tools.getToolsPage("zh-CN");
    const en = tools.getToolsPage("en");
    expect(zh.tools.length).toBe(projectsData.length);
    expect(zh.categories.length).toBe(projectsConfig.categories.length);
    const first = zh.tools[0];
    const firstData = projectsData[0];
    if (first === undefined || firstData === undefined) throw new Error("fixture projects missing");
    expect(first.key).toBe(firstData.key);
    expect(first.categoryLabel).toBe(
      projectsConfig.categories.find((category) => category.key === firstData.category)?.label ?? firstData.category,
    );
    expect(first.phaseLabel).toBe("建设中");
    expect(en.tools[0]?.phaseLabel).toBe("Building");
    expect(zh.filterAllLabel).toBe("全部");
  });

  it("about renders markdown and groups skills in configured category order", () => {
    const zh = createAboutModule().getAboutPage("zh-CN");
    expect(zh.html).toContain("<h1 id=");
    expect(zh.title).toBe("关于");
    expect(zh.skills.title).toBe("技能清单");
    const total = zh.skills.groups.reduce((sum, group) => sum + group.items.length, 0);
    expect(total).toBe(skillsData.length);
    expect(zh.skills.groups.map((group) => group.key)).toEqual(
      skillsConfig.categories
        .filter((category) => skillsData.some((item) => item.category === category.key))
        .map((category) => category.key),
    );
    expect(zh.skills.groups.flatMap((group) => group.items).every((item) => item.levelLabel !== undefined)).toBe(true);
    const withLevel = zh.skills.groups.flatMap((group) => group.items).find((item) => item.levelLabel !== undefined);
    expect(withLevel?.levelLabel).toBe("熟悉");

    const en = createAboutModule().getAboutPage("en");
    expect(en.title).toBe("About");
    expect(en.skills.items[0]?.levelLabel).toBe("Intermediate");
    expect(en.skills.countLabel).toBe("skills");
  });

  it("groupSkills omits empty categories and keeps configured order", () => {
    const groups = groupSkills(
      [
        { key: "a", label: "A" },
        { key: "b", label: "B" },
      ],
      [{ name: "x", description: "d", icon: "i", category: "b" }],
    );
    expect(groups.map((group) => group.key)).toEqual(["b"]);
    expect(groups[0]?.items.length).toBe(1);
  });
});
