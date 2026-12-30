import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildContent,
  CONFIG_SOURCES,
  ContentSyncError,
  DATA_SOURCES,
  listFiles,
  REQUIRED_DOCUMENT,
} from "../../scripts/content/pipeline.mjs";

const FIXTURE_DIR = fileURLToPath(new URL("../fixtures/content", import.meta.url));
const tempDirs: string[] = [];

function copyFixture(mutate?: (dir: string) => void): string {
  const dir = mkdtempSync(join(tmpdir(), "himi-content-test-"));
  tempDirs.push(dir);
  cpSync(FIXTURE_DIR, dir, { recursive: true });
  mutate?.(dir);
  return dir;
}

async function expectIssues(dir: string, pattern: RegExp): Promise<void> {
  let error: unknown;
  try {
    await buildContent(dir);
  } catch (caught) {
    error = caught;
  }
  expect(error).toBeInstanceOf(ContentSyncError);
  expect((error as ContentSyncError).issues.join("\n")).toMatch(pattern);
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

describe("content pipeline (himi-content -> generated content)", () => {
  it("validates the fixture and produces deterministic generated files", async () => {
    const first = await buildContent(FIXTURE_DIR);
    const second = await buildContent(FIXTURE_DIR);
    expect(first.generatedFiles.size).toBe(2 + Object.keys(CONFIG_SOURCES).length + 1 + DATA_SOURCES.length);
    expect(first.publicFiles.size).toBe(1);
    expect([...first.publicFiles.keys()]).toEqual(["content/spec/about-illustration.webp"]);
    expect(first.manifest).toEqual(second.manifest);
    expect([...first.generatedFiles.keys()].sort()).toEqual([...second.generatedFiles.keys()].sort());
    expect(first.generatedFiles.get("manifest.json")).toBe(second.generatedFiles.get("manifest.json"));
    expect(first.manifest.counts).toMatchObject({
      documents: 1,
      skills: 2,
      projects: 1,
      music: 1,
      timeline: 0,
      anime: 0,
      compass: 0,
      devices: 0,
      friends: 0,
      games: 0,
    });
    const site = JSON.parse(first.generatedFiles.get("config/site.json") ?? "{}");
    expect(site.title).toBe("Himi");
    expect(site.themeColor.hue).toBe(240);
    const documents = JSON.parse(first.generatedFiles.get("documents.json") ?? "{}");
    expect(Object.keys(documents)).toEqual([REQUIRED_DOCUMENT]);
    expect(documents[REQUIRED_DOCUMENT]).toContain("# Himi");
    expect(first.manifest.configFiles).toContain("config/footer.json");
    expect(first.manifest.sourceDigest).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it("rejects unknown config keys and unsupported config files", async () => {
    await expectIssues(
      copyFixture((dir) => {
        writeFileSync(
          join(dir, "config", "site.yaml"),
          `${readFileSync(join(dir, "config", "site.yaml"), "utf8")}\nunknownKey: true\n`,
        );
      }),
      /site\.unknownKey: 不支持的配置键/,
    );
    await expectIssues(
      copyFixture((dir) => {
        writeFileSync(join(dir, "config", "extra.yaml"), "enable: true\n");
      }),
      /config\/extra\.yaml: 新 himi 不支持的配置文件/,
    );
  });

  it("rejects invalid data shapes, category references and duplicates", async () => {
    await expectIssues(
      copyFixture((dir) => {
        const file = join(dir, "data", "skills.ts");
        writeFileSync(file, readFileSync(file, "utf8").replace('category: "frontend"', 'category: "missing"'));
      }),
      /未在配置的 categories 中定义/,
    );
    await expectIssues(
      copyFixture((dir) => {
        const file = join(dir, "data", "skills.ts");
        writeFileSync(file, readFileSync(file, "utf8").replace('name: ".NET"', 'name: "Vite"'));
      }),
      /重复的技能名/,
    );
    await expectIssues(
      copyFixture((dir) => {
        const file = join(dir, "data", "music.ts");
        writeFileSync(file, readFileSync(file, "utf8").replace("duration: 120", 'duration: "120"'));
      }),
      /data\/music\.ts\[0\]\.duration: 应为正数/,
    );
  });

  it("requires the about document", async () => {
    await expectIssues(
      copyFixture((dir) => {
        rmSync(join(dir, "content", "spec", "about.md"));
      }),
      /content\/spec\/about\.md: 必需页面正文缺失/,
    );
  });

  it("accepts optional banner images and rejects non-string image paths", async () => {
    const dir = copyFixture((fixtureDir) => {
      const file = join(fixtureDir, "config", "site.yaml");
      const text = readFileSync(file, "utf8").replace(
        "desktop: assets/images/banner/desktop/1.webp\n    mobile: assets/images/banner/mobile/1.webp\n",
        "desktop: assets/images/banner/custom.webp\n",
      );
      writeFileSync(file, text);
    });
    const result = await buildContent(dir);
    const site = JSON.parse(result.generatedFiles.get("config/site.json") ?? "{}");
    expect(site.banner.images.desktop).toBe("assets/images/banner/custom.webp");
    expect(site.banner.images.mobile).toBeUndefined();
    await expectIssues(
      copyFixture((fixtureDir) => {
        const file = join(fixtureDir, "config", "site.yaml");
        writeFileSync(
          file,
          readFileSync(file, "utf8").replace("desktop: assets/images/banner/desktop/1.webp", "desktop: 123"),
        );
      }),
      /site\.banner\.images\.desktop/,
    );
  });

  it("maps public/, assets/ and content/ non-markdown files to explicit public paths", async () => {
    const dir = copyFixture((fixtureDir) => {
      mkdirSync(join(fixtureDir, "assets", "images"), { recursive: true });
      mkdirSync(join(fixtureDir, "public"), { recursive: true });
      mkdirSync(join(fixtureDir, "content", "spec"), { recursive: true });
      writeFileSync(join(fixtureDir, "assets", "images", "logo.txt"), "asset-logo");
      writeFileSync(join(fixtureDir, "public", "robots-test.txt"), "public-robots");
      writeFileSync(join(fixtureDir, "content", "spec", "pic.bin"), Buffer.from([1, 2, 3]));
    });
    const result = await buildContent(dir);
    expect([...result.publicFiles.keys()].sort()).toEqual([
      "assets/images/logo.txt",
      "content/spec/about-illustration.webp",
      "content/spec/pic.bin",
      "robots-test.txt",
    ]);
    expect(result.publicFiles.get("assets/images/logo.txt")?.toString("utf8")).toBe("asset-logo");
    expect(result.publicFiles.get("robots-test.txt")?.toString("utf8")).toBe("public-robots");
    const documents = JSON.parse(result.generatedFiles.get("documents.json") ?? "{}");
    expect(Object.keys(documents)).toEqual(["spec/about.md"]);
    expect(result.manifest.publicFiles).toEqual([
      "assets/images/logo.txt",
      "content/spec/about-illustration.webp",
      "content/spec/pic.bin",
      "robots-test.txt",
    ]);
    expect(listFiles(join(dir, "assets"))).toContain("images/logo.txt");
  });
});
