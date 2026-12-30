import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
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
});
