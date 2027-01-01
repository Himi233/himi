import { describe, expect, it } from "vitest";
import { createApplication } from "@/host/application";
import type { IAboutContentSource } from "@/modules/about/application/ports";
import { createGetAboutPage } from "@/modules/about/application/use-cases/get-about-page";
import type { AboutContent } from "@/modules/about/domain/model";

const fixture: AboutContent = {
  document: {
    path: "spec/about.md",
    html: '<h1 id="fake-about">Fake About<a class="anchor" href="#fake-about"><span>#</span></a></h1><p>Hello <strong>Himi</strong>.</p>',
  },
  categories: [
    { key: "front", label: "Frontend", icon: "mdi:web" },
    { key: "empty", label: "Empty" },
    { key: "ops", label: "Ops" },
  ],
  skills: [
    { name: "Svelte", description: "Reactive UI", icon: "mdi:svelte", category: "front", level: "intermediate" },
    { name: "Docker", description: "Containers", icon: "mdi:docker", category: "ops", level: "future-level" },
  ],
};

describe("about application service", () => {
  it("reads through the injected port and projects domain data for both locales", () => {
    let calls = 0;
    const contentSource: IAboutContentSource = {
      load() {
        calls += 1;
        return fixture;
      },
    };
    const getAboutPage = createGetAboutPage({ contentSource });

    const zh = getAboutPage("zh-CN");
    expect(calls).toBe(1);
    expect(zh.html).toContain('<h1 id="fake-about">Fake About<a class="anchor" href="#fake-about">');
    expect(zh.title).toBe("关于");
    expect(zh.skills.title).toBe("技能清单");
    expect(zh.skills.countLabel).toBe("项技能");
    expect(zh.skills.categories).toEqual([
      { key: "front", label: "Frontend", icon: "mdi:web" },
      { key: "empty", label: "Empty" },
      { key: "ops", label: "Ops" },
    ]);
    expect(zh.skills.groups.map((group) => group.key)).toEqual(["front", "ops"]);
    expect(zh.skills.items).toEqual([
      {
        name: "Svelte",
        description: "Reactive UI",
        icon: "mdi:svelte",
        category: "front",
        level: "intermediate",
        levelValue: 2,
        levelLabel: "熟悉",
      },
      {
        name: "Docker",
        description: "Containers",
        icon: "mdi:docker",
        category: "ops",
        level: "future-level",
        levelLabel: "future-level",
      },
    ]);

    const en = getAboutPage("en");
    expect(calls).toBe(2);
    expect(en.title).toBe("About");
    expect(en.skills.title).toBe("Skills");
    expect(en.skills.countLabel).toBe("skills");
    expect(en.skills.items[0]?.levelLabel).toBe("Intermediate");
  });

  it("host composition injects the assembled about module", () => {
    const services = createApplication({});
    expect(services.about.getAboutPage("zh-CN").skills.title).toBe("技能清单");
  });
});
