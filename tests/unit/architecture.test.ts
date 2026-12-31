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
      expect(existsSync(join(modulesRoot, entry, "domain", "ports.ts")), `${entry} needs domain/ports.ts`).toBe(true);
      expect(existsSync(join(modulesRoot, entry, "index.ts")), `${entry} needs index.ts`).toBe(true);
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
        const fromPageToApplication =
          file.relativePath.startsWith("pages/") && target.startsWith(`modules/${targetModule}/application/`);
        expect(publicEntry || fromPageToApplication, `${file.relativePath} -> ${specifier}`).toBe(true);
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

/**
 * S2 PR-G1 目标目录基线：src/ 顶层只允许目标分层加过渡存量。
 * - TARGET_SRC_ROOT_FILES / TARGET_SRC_DIRECTORIES 是最终结构；
 * - LEGACY_ROOT_FILES / LEGACY_SRC_DIRECTORIES 只减不增，删除后同步收窄并集。
 * 新增顶层目录或文件前，先更新架构文档与这里的目标结构，而不是扩过渡清单。
 */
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
const LEGACY_SRC_DIRECTORIES = ["components/", "content/", "data/"] as const;
const LEGACY_SRC_ROOT_FILES = ["content.config.ts", "env-legacy.d.ts", "global.d.ts"] as const;

describe("S2 target directory map (PR-G1)", () => {
  it("keeps src top-level directories within the target map plus shrink-only legacy roots", () => {
    const directories = readdirSync(SRC_ROOT, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `${entry.name}/`)
      .sort();
    expect(directories).toEqual([...TARGET_SRC_DIRECTORIES, ...LEGACY_SRC_DIRECTORIES].sort());
  });

  it("keeps src root files within Astro conventions plus shrink-only legacy files", () => {
    const rootFiles = readdirSync(SRC_ROOT, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort();
    expect(rootFiles).toEqual([...TARGET_SRC_ROOT_FILES, ...LEGACY_SRC_ROOT_FILES].sort());
  });
});

/**
 * S2 过渡期棘轮：旧主题目录是只减不增的存量，新分层不得再引用它。
 * 每迁完一个页面 / 端点，就从 LEGACY_PAGE_ALLOWLIST 删除对应条目；
 * 列表只允许缩小，新增引用会让测试失败。
 */
const LEGACY_DIRECTORIES = [
  "assets/images/",
  "components/",
  "content/",
  "crosscutting/config/legacy/",
  "data/",
  "shared/types/",
  "shared/utils/",
  "styles/theme/",
] as const;

const LEGACY_ALIAS_TARGETS: Readonly<Record<string, string>> = {
  "@assets/": "assets/",
  "@components/": "components/",
  "@config/": "crosscutting/config/legacy/",
  "@utils/": "shared/utils/",
};

const LEGACY_ROOT_FILES = new Set<string>(LEGACY_SRC_ROOT_FILES);

const LEGACY_PAGE_ALLOWLIST = [
  "pages/about.astro",
  "pages/shell-styles/[sheet].css.ts",
  "pages/tools.astro",
  "pages/widget-data/[name].json.ts",
] as const;

/**
 * S2 PR-D 过渡：页面组合从 `src/pages` 迁入模块应用层页面文件后，旧主题组件仍由这些文件渲染。
 * 该清单只减不增：某页面重写完成（不再引用旧主题）后，立即从清单删除对应条目。
 */
const LEGACY_MODULE_PAGE_ALLOWLIST = [
  "modules/about/application/pages/AboutPage.astro",
  "modules/articles/application/pages/ArticlesPage.astro",
  "modules/home/application/pages/HomePage.astro",
  "modules/tools/application/pages/ToolsPage.astro",
] as const;

function legacyTargetOf(fromRelativePath: string, specifier: string): string | undefined {
  for (const [alias, target] of Object.entries(LEGACY_ALIAS_TARGETS)) {
    if (specifier.startsWith(alias)) return `${target}${specifier.slice(alias.length)}`;
  }
  return toSourcePath(fromRelativePath, specifier);
}

function isLegacyTarget(target: string | undefined): boolean {
  if (target === undefined || target === "styles/global.css") return false;
  return LEGACY_DIRECTORIES.some((directory) => target.startsWith(directory));
}

function importsLegacyTheme(file: { relativePath: string; imports: string[] }): boolean {
  return file.imports.some((specifier) => {
    return isLegacyTarget(legacyTargetOf(file.relativePath, specifier));
  });
}

describe("S2 legacy theme isolation (ratchet)", () => {
  it("keeps new layers free of legacy theme imports", () => {
    for (const file of files) {
      if (file.relativePath.startsWith("pages/")) continue;
      if (LEGACY_ROOT_FILES.has(file.relativePath)) continue;
      if (LEGACY_DIRECTORIES.some((directory) => file.relativePath.startsWith(directory))) continue;
      if ((LEGACY_MODULE_PAGE_ALLOWLIST as readonly string[]).includes(file.relativePath)) continue;
      for (const specifier of file.imports) {
        const target = legacyTargetOf(file.relativePath, specifier);
        expect(isLegacyTarget(target), `${file.relativePath} -> ${specifier}`).toBe(false);
      }
    }
  });

  it("only lets allowlisted pages import the legacy theme", () => {
    const pagesUsingLegacy = files
      .filter((file) => file.relativePath.startsWith("pages/") && importsLegacyTheme(file))
      .map((file) => file.relativePath)
      .sort();
    expect(pagesUsingLegacy).toEqual([...LEGACY_PAGE_ALLOWLIST].sort());
  });

  it("only lets allowlisted module application pages render the legacy theme", () => {
    const modulePagesUsingLegacy = files
      .filter((file) => file.relativePath.startsWith("modules/") && importsLegacyTheme(file))
      .map((file) => file.relativePath)
      .sort();
    expect(modulePagesUsingLegacy).toEqual([...LEGACY_MODULE_PAGE_ALLOWLIST].sort());
  });

  it("keeps one i18n implementation with only en and zh-CN dictionaries", () => {
    expect(existsSync(join(SRC_ROOT, "i18n"))).toBe(false);
    expect(existsSync(join(SRC_ROOT, "crosscutting", "i18n", "legacy"))).toBe(false);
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
      expect(existsSync(join(SRC_ROOT, "shared", "utils", name))).toBe(false);
      expect(existsSync(join(SRC_ROOT, "crosscutting", "theme", name))).toBe(true);
    }
    expect(existsSync(join(SRC_ROOT, "shared", "constants"))).toBe(false);
    expect(existsSync(join(SRC_ROOT, "crosscutting", "site", "icon.ts"))).toBe(true);
    expect(existsSync(join(SRC_ROOT, "crosscutting", "site", "site-config.ts"))).toBe(true);
    expect(existsSync(join(SRC_ROOT, "user"))).toBe(false);
  });

  it("keeps the shared shell in shared/ui with the legacy copies removed", () => {
    for (const path of [
      "components/organisms/TopAppBar.astro",
      "components/organisms/Footer.astro",
      "components/organisms/SiteNavigationDrawer.svelte",
      "components/atoms/blog/FooterBar.astro",
      "components/atoms/overlay/Snackbar.svelte",
      "components/organisms/BannerStage.astro",
      "components/organisms/CategoryBar.astro",
      "components/organisms/ContextMenu.svelte",
      "components/organisms/DisplaySettings.svelte",
      "components/organisms/FloatingControls.astro",
      "components/organisms/LightDarkSwitch.svelte",
      "components/organisms/RouteProgress.svelte",
      "components/organisms/Search.svelte",
      "components/organisms/SideBar.astro",
      "components/system/ConfigCarrier.astro",
      "components/system/ImageFallback.astro",
      "components/system/UmamiRuntime.astro",
    ]) {
      expect(existsSync(join(SRC_ROOT, path)), path).toBe(false);
    }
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
    const shellFiles = files.filter((file) => file.relativePath.startsWith("shared/ui/"));
    expect(shellFiles.some((file) => importsLegacyTheme(file))).toBe(false);
  });

  it("keeps the shared app layout in shared/ui with the legacy layouts removed", () => {
    for (const path of ["layouts/Layout.astro", "layouts/MainGridLayout.astro"]) {
      expect(existsSync(join(SRC_ROOT, path)), path).toBe(false);
    }
    expect(existsSync(join(SRC_ROOT, "shared/ui/layouts/AppLayout.astro"))).toBe(true);
    for (const name of ["home", "articles", "tools", "about"]) {
      const capitalized = `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
      const page = readFileSync(join(SRC_ROOT, `modules/${name}/application/pages/${capitalized}Page.astro`), "utf8");
      expect(page, name).toContain('from "@/shared/ui/layouts/AppLayout.astro"');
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

  it("keeps src/ from reaching into build-time sources except the known adapters", () => {
    // `build/` holds the Astro integration and the Markdown plugins: build-only
    // code with no server or browser counterpart. Site code may only borrow the
    // Markdown helpers that still need the plugin implementation, and this
    // allowlist is shrink-only — S2 removes these adapters with the legacy theme.
    const importers = files
      .filter((file) => file.imports.some((specifier) => specifier.includes("/build/")))
      .map((file) => file.relativePath)
      .sort();
    expect(importers).toEqual([
      "shared/utils/acfun.ts",
      "shared/utils/bilibili.ts",
      "shared/utils/markdown-assets.ts",
      "shared/utils/youtube.ts",
    ]);
  });
});
