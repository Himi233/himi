import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const SRC_ROOT = join(process.cwd(), "src");
const SOURCE_EXTENSIONS = [".ts", ".svelte", ".astro"];

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...walk(full));
    } else if (SOURCE_EXTENSIONS.some((extension) => entry.endsWith(extension))) {
      files.push(full);
    }
  }
  return files;
}

function importsOf(file: string): string[] {
  const text = readFileSync(file, "utf8");
  const specifiers: string[] = [];
  const pattern = /(?:from|import)\s+["']([^"']+)["']/g;
  for (const match of text.matchAll(pattern)) {
    const specifier = match[1];
    if (specifier !== undefined) specifiers.push(specifier);
  }
  return specifiers;
}

/** 把 `@/...` 与相对导入解析成相对 `src/` 的源码路径；外部包返回 undefined。 */
function toSourcePath(fromRelativePath: string, specifier: string): string | undefined {
  let target: string;
  if (specifier.startsWith("@/")) {
    target = specifier.slice(2);
  } else if (specifier.startsWith(".")) {
    target = posix.join(posix.dirname(fromRelativePath), specifier);
  } else {
    return undefined;
  }
  target = posix.normalize(target).replace(/\.(ts|tsx|js|jsx|mjs|svelte|astro)$/, "");
  if (target.endsWith("/index")) target = target.slice(0, -"/index".length);
  return target;
}

function moduleNameOf(path: string): string | undefined {
  const match = /^modules\/([^/]+)(?:\/|$)/.exec(path);
  return match?.[1];
}

const files = walk(SRC_ROOT).map((full) => ({
  path: full,
  relativePath: relative(SRC_ROOT, full).split(sep).join("/"),
  imports: importsOf(full),
}));

describe("architecture boundaries (skeleton-level)", () => {
  it("keeps domain code independent from infrastructure", () => {
    const domainFiles = files.filter((file) => /^modules\/[^/]+\/domain\//.test(file.relativePath));
    for (const file of domainFiles) {
      for (const specifier of file.imports) {
        expect(specifier, `${file.relativePath} -> ${specifier}`).not.toMatch(
          /^@\/(shared\/infrastructure|modules\/[^/]+\/infrastructure)/,
        );
        expect(specifier, `${file.relativePath} -> ${specifier}`).not.toContain("/infrastructure/");
      }
    }
  });

  it("keeps domain code independent from application, host, UI and HTTP", () => {
    const domainFiles = files.filter((file) => /^modules\/[^/]+\/domain\//.test(file.relativePath));
    for (const file of domainFiles) {
      for (const specifier of file.imports) {
        const target = toSourcePath(file.relativePath, specifier);
        expect(target ?? specifier, `${file.relativePath} -> ${specifier}`).not.toMatch(
          /^(?:modules\/[^/]+\/(?:application|infrastructure)|shared\/(?:infrastructure|ui)|host|pages)(?:\/|$)/,
        );
      }
      expect(readFileSync(file.path, "utf8"), file.relativePath).not.toMatch(/\bfetch\s*\(/);
    }
  });

  it("keeps application code independent from infrastructure and HTTP", () => {
    const applicationFiles = files.filter((file) => /^modules\/[^/]+\/application\//.test(file.relativePath));
    for (const file of applicationFiles) {
      for (const specifier of file.imports) {
        const target = toSourcePath(file.relativePath, specifier);
        expect(target ?? specifier, `${file.relativePath} -> ${specifier}`).not.toMatch(
          /^(?:modules\/[^/]+\/infrastructure|shared\/infrastructure)(?:\/|$)/,
        );
        expect(specifier, `${file.relativePath} -> ${specifier}`).not.toBe("ky");
      }
      expect(readFileSync(file.path, "utf8"), file.relativePath).not.toMatch(/\bfetch\s*\(/);
    }
  });

  it("requires ports and a public entry when a module owns infrastructure", () => {
    const modulesRoot = join(SRC_ROOT, "modules");
    for (const entry of readdirSync(modulesRoot)) {
      if (!statSync(join(modulesRoot, entry)).isDirectory()) continue;
      if (!existsSync(join(modulesRoot, entry, "infrastructure"))) continue;
      expect(
        existsSync(join(modulesRoot, entry, "application", "ports.ts")),
        `${entry} needs application/ports.ts`,
      ).toBe(true);
      expect(existsSync(join(modulesRoot, entry, "index.ts")), `${entry} needs index.ts`).toBe(true);
      expect(existsSync(join(modulesRoot, entry, "domain", "ports.ts")), `${entry} must not have domain/ports.ts`).toBe(
        false,
      );
      expect(
        existsSync(join(modulesRoot, entry, "application", "service.ts")),
        `${entry} must not have service.ts`,
      ).toBe(false);
    }
  });

  it("names application port interfaces with an I prefix", () => {
    const portFiles = files.filter((file) => /^modules\/[^/]+\/application\/ports\.ts$/.test(file.relativePath));
    expect(portFiles.length).toBeGreaterThan(0);
    for (const file of portFiles) {
      const source = readFileSync(file.path, "utf8");
      const names = [...source.matchAll(/export\s+(?:interface|type)\s+(\w+)/g)].map((match) => match[1] ?? "");
      expect(names.length, `${file.relativePath} should declare a port`).toBeGreaterThan(0);
      for (const name of names) {
        expect(name, `${file.relativePath} -> ${name}`).toMatch(/^I[A-Z]/);
      }
    }
  });

  it("keeps application code free of content source and site configuration imports", () => {
    const applicationFiles = files.filter((file) => /^modules\/[^/]+\/application\//.test(file.relativePath));
    for (const file of applicationFiles) {
      for (const specifier of file.imports) {
        expect(specifier, `${file.relativePath} -> ${specifier}`).not.toMatch(/^@\/crosscutting\/content(?:\/|$)/);
        expect(specifier, `${file.relativePath} -> ${specifier}`).not.toMatch(/^@\/crosscutting\/site(?:\/|$)/);
        expect(specifier, `${file.relativePath} -> ${specifier}`).not.toMatch(/^@\/generated\/content(?:\/|$)/);
      }
    }
  });

  it("keeps module components free of direct HTTP imports", () => {
    const componentFiles = files.filter((file) => /^modules\/[^/]+\/application\/components\//.test(file.relativePath));
    for (const file of componentFiles) {
      for (const specifier of file.imports) {
        expect(specifier, `${file.relativePath} -> ${specifier}`).not.toContain("shared/infrastructure/http");
        expect(specifier, `${file.relativePath} -> ${specifier}`).not.toContain("/infrastructure/");
      }
    }
  });

  it("keeps shared UI free of host, modules and infrastructure imports", () => {
    const uiFiles = files.filter((file) => file.relativePath.startsWith("shared/ui/"));
    for (const file of uiFiles) {
      for (const specifier of file.imports) {
        expect(specifier, `${file.relativePath} -> ${specifier}`).not.toMatch(
          /^@\/(host|modules|shared\/infrastructure)/,
        );
        expect(specifier, `${file.relativePath} -> ${specifier}`).not.toMatch(/^\.\.\/.*(host|modules|infrastructure)/);
      }
    }
  });

  it("keeps pages free of direct module infrastructure imports", () => {
    const pageFiles = files.filter((file) => file.relativePath.startsWith("pages/"));
    for (const file of pageFiles) {
      for (const specifier of file.imports) {
        expect(specifier, `${file.relativePath} -> ${specifier}`).not.toMatch(/modules\/[^/]+\/infrastructure/);
      }
    }
  });

  it("restricts third-party request libraries to shared/infrastructure/http", () => {
    const requestLibraries = new Set(["ky"]);
    for (const file of files) {
      if (file.relativePath.startsWith("shared/infrastructure/http/")) continue;
      for (const specifier of file.imports) {
        expect(requestLibraries.has(specifier), `${file.relativePath} -> ${specifier}`).toBe(false);
      }
    }
  });

  it("keeps shared contracts self-contained", () => {
    const contractFiles = files.filter((file) => file.relativePath.startsWith("shared/contracts/"));
    for (const file of contractFiles) {
      for (const specifier of file.imports) {
        const target = toSourcePath(file.relativePath, specifier);
        expect(target?.startsWith("shared/contracts/") ?? false, `${file.relativePath} -> ${specifier}`).toBe(true);
      }
    }
  });

  it("keeps cross-module imports behind shared contracts or a module public entry", () => {
    for (const file of files) {
      const ownModule = moduleNameOf(file.relativePath);
      for (const specifier of file.imports) {
        const target = toSourcePath(file.relativePath, specifier);
        if (target === undefined || !target.startsWith("modules/")) continue;
        const targetModule = moduleNameOf(target);
        if (targetModule === undefined) continue;
        if (ownModule !== undefined && ownModule === targetModule) continue;
        const publicEntry = target === `modules/${targetModule}`;
        const fromPageToModulePage =
          file.relativePath.startsWith("pages/") && target.startsWith(`modules/${targetModule}/pages/`);
        expect(publicEntry || fromPageToModulePage, `${file.relativePath} -> ${specifier}`).toBe(true);
      }
    }
  });

  it("keeps module infrastructure private to the infrastructure layer and module entry", () => {
    for (const file of files) {
      for (const specifier of file.imports) {
        const target = toSourcePath(file.relativePath, specifier);
        const match = target === undefined ? null : /^modules\/([^/]+)\/infrastructure(?:\/|$)/.exec(target);
        if (match === null) continue;
        const targetModule = match[1];
        const allowed =
          file.relativePath.startsWith(`modules/${targetModule}/infrastructure/`) ||
          file.relativePath === `modules/${targetModule}/index.ts`;
        expect(allowed, `${file.relativePath} -> ${specifier}`).toBe(true);
      }
    }
  });

  it("keeps generated content imports inside crosscutting/content", () => {
    for (const file of files) {
      if (file.relativePath.startsWith("crosscutting/content/")) continue;
      for (const specifier of file.imports) {
        expect(specifier, `${file.relativePath} -> ${specifier}`).not.toMatch(/^@\/generated\/content(?:\/|$)/);
      }
    }
  });
});

const TARGET_SRC_DIRECTORIES = [
  "assets/",
  "crosscutting/",
  "generated/",
  "host/",
  "modules/",
  "pages/",
  "shared/",
  "styles/",
] as const;
const TARGET_SRC_ROOT_FILES = ["env.d.ts", "middleware.ts"] as const;

describe("S2 target directory map (final)", () => {
  it("keeps src top-level directories within the target map", () => {
    const directories = readdirSync(SRC_ROOT, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `${entry.name}/`)
      .sort();
    expect(directories).toEqual([...TARGET_SRC_DIRECTORIES].sort());
  });

  it("keeps src root files within the target map", () => {
    const rootFiles = readdirSync(SRC_ROOT, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort();
    expect(rootFiles).toEqual([...TARGET_SRC_ROOT_FILES].sort());
  });

  it("keeps removed legacy theme paths removed", () => {
    for (const path of [
      "components",
      "content",
      "data",
      "layouts",
      "user",
      "i18n",
      "shared/constants",
      "shared/utils",
      "shared/types",
      "shared/infrastructure/http/legacy-client.ts",
      "crosscutting/config/legacy",
      "crosscutting/i18n/legacy",
      "styles/theme",
      "assets/images",
      "content.config.ts",
      "env-legacy.d.ts",
      "global.d.ts",
    ]) {
      expect(existsSync(join(SRC_ROOT, path)), path).toBe(false);
    }
  });

  it("keeps legacy path aliases out of source imports", () => {
    for (const file of files) {
      for (const specifier of file.imports) {
        expect(specifier, `${file.relativePath} -> ${specifier}`).not.toMatch(/^@(components|utils|config|assets)\//);
      }
    }
  });
});

describe("S2 theme runtime and UI boundaries", () => {
  it("keeps one i18n implementation with only en and zh-CN dictionaries", () => {
    expect(readdirSync(join(SRC_ROOT, "crosscutting", "i18n", "dictionaries")).sort()).toEqual(["en.ts", "zh-CN.ts"]);
  });

  it("keeps one theme and site runtime under crosscutting", () => {
    for (const name of [
      "theme-utils.ts",
      "setting-utils.ts",
      "mc-types.ts",
      "mc-utils.ts",
      "preferences-storage.ts",
      "default-scheme-style.ts",
    ]) {
      expect(existsSync(join(SRC_ROOT, "crosscutting", "theme", name)), name).toBe(true);
    }
    for (const path of [
      "crosscutting/site/icon.ts",
      "crosscutting/site/site-config.ts",
      "crosscutting/site/fonts.ts",
      "crosscutting/site/font-options.ts",
      "crosscutting/site/font-types.ts",
    ]) {
      expect(existsSync(join(SRC_ROOT, path)), path).toBe(true);
    }
  });

  it("keeps the shared shell in shared/ui and the legacy copies removed", () => {
    for (const path of [
      "shared/ui/organisms/TopAppBar.astro",
      "shared/ui/organisms/Footer.astro",
      "shared/ui/organisms/SiteNavigationDrawer.svelte",
      "shared/ui/atoms/FooterBar.astro",
      "shared/ui/atoms/ConfigCarrier.astro",
      "shared/ui/atoms/ImageFallback.astro",
      "shared/ui/atoms/UmamiRuntime.astro",
      "shared/ui/organisms/BannerStage.astro",
      "shared/ui/organisms/CategoryBar.astro",
      "shared/ui/organisms/ContextMenu.svelte",
      "shared/ui/organisms/DisplaySettings.svelte",
      "shared/ui/organisms/FloatingControls.astro",
      "shared/ui/organisms/LightDarkSwitch.svelte",
      "shared/ui/organisms/RouteProgress.svelte",
      "shared/ui/organisms/Search.svelte",
      "shared/ui/organisms/SideBar.astro",
      "shared/ui/organisms/Snackbar.svelte",
    ]) {
      expect(existsSync(join(SRC_ROOT, path)), path).toBe(true);
    }
    for (const path of [
      "components/organisms/TopAppBar.astro",
      "components/organisms/Footer.astro",
      "components/organisms/SiteNavigationDrawer.svelte",
      "components/atoms/blog/FooterBar.astro",
      "components/system/ConfigCarrier.astro",
    ]) {
      expect(existsSync(join(SRC_ROOT, path)), path).toBe(false);
    }
  });

  it("keeps the shared app layout in shared/ui for all four pages", () => {
    for (const path of ["layouts/Layout.astro", "layouts/MainGridLayout.astro"]) {
      expect(existsSync(join(SRC_ROOT, path)), path).toBe(false);
    }
    expect(existsSync(join(SRC_ROOT, "shared/ui/layouts/AppLayout.astro"))).toBe(true);
    for (const name of ["home", "articles", "tools", "about"]) {
      const page = readFileSync(join(SRC_ROOT, `modules/${name}/pages/${name}.astro`), "utf8");
      expect(page, name).toContain('from "@/shared/ui/layouts/AppLayout.astro"');
      expect(existsSync(join(SRC_ROOT, `modules/${name}/application/pages`)), `${name} old page path`).toBe(false);
    }
  });

  it("keeps one Icon implementation behind virtual:himi-icons", () => {
    const importers = files
      .filter((file) => file.imports.includes("virtual:himi-icons"))
      .map((file) => file.relativePath);
    expect(importers).toEqual(["shared/ui/atoms/Icon.svelte"]);

    const tsconfig = readFileSync(join(process.cwd(), "tsconfig.json"), "utf8");
    expect(tsconfig).toMatch(/"@iconify\/svelte":\s*\[\s*"src\/shared\/ui\/atoms\/Icon\.svelte"\s*\]/);

    const integration = readFileSync(join(process.cwd(), "build", "integration", "index.ts"), "utf8");
    expect(integration).toContain('join(src, "shared/ui/atoms/Icon.svelte")');
    expect(integration).not.toContain('join(src, "components/atoms/display/Icon.svelte")');
  });

  it("keeps src/ out of build-time sources now that the legacy adapters are gone", () => {
    const importers = files
      .filter((file) => file.imports.some((specifier) => specifier.includes("/build/")))
      .map((file) => file.relativePath)
      .sort();
    expect(importers).toEqual([]);
  });
});
