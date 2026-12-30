import { describe, expect, it } from "vitest";
import {
  animeData,
  compassData,
  contentManifest,
  devicesData,
  getAboutDocument,
  getDocument,
  musicTracks,
  profileConfig,
  projectsConfig,
  projectsData,
  siteConfig,
  skillsConfig,
  skillsData,
  timelineData,
} from "@/crosscutting/content";

describe("generated content loader", () => {
  it("exposes validated site/profile/category configs and datasets", () => {
    expect(siteConfig.site).toBe("https://himi.net.cn/");
    expect(siteConfig.title).toBe("Himi");
    expect(siteConfig.themeColor.hue).toBe(240);
    expect(profileConfig.name.length).toBeGreaterThan(0);
    expect(projectsConfig.categories.length).toBeGreaterThan(0);
    expect(skillsConfig.categories.length).toBeGreaterThan(0);
    expect(skillsData.length).toBeGreaterThan(0);
    expect(projectsData.length).toBeGreaterThan(0);
    expect(musicTracks.length).toBeGreaterThan(0);
    expect(timelineData.length).toBeGreaterThanOrEqual(0);
    expect(animeData).toEqual([]);
    expect(compassData).toEqual([]);
    expect(devicesData).toEqual([]);
  });

  it("keeps manifest counts in sync with loaded data", () => {
    expect(contentManifest.source).toBe("himi-content");
    expect(contentManifest.counts.skills).toBe(skillsData.length);
    expect(contentManifest.counts.projects).toBe(projectsData.length);
    expect(contentManifest.counts.music).toBe(musicTracks.length);
    expect(contentManifest.counts.timeline).toBe(timelineData.length);
  });

  it("serves the about document from synced markdown", () => {
    const about = getAboutDocument();
    expect(about).toBe(getDocument("spec/about.md"));
    expect(about.startsWith("![")).toBe(true);
    expect(about).toContain("# Himi");
    expect(getDocument("spec/missing.md")).toBeUndefined();
  });
});
