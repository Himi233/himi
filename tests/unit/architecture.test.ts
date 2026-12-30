import { readdirSync, readFileSync, statSync } from "node:fs";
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

  it("keeps module infrastructure private to the infrastructure layer, module entry and host", () => {
    for (const file of files) {
      for (const specifier of file.imports) {
        const target = toSourcePath(file.relativePath, specifier);
        const match = target === undefined ? null : /^modules\/([^/]+)\/infrastructure(?:\/|$)/.exec(target);
        if (match === null) continue;
        const targetModule = match[1];
        const allowed =
          file.relativePath.startsWith(`modules/${targetModule}/infrastructure/`) ||
          file.relativePath === `modules/${targetModule}/index.ts` ||
          file.relativePath.startsWith("host/");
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
