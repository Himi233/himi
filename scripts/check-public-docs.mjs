#!/usr/bin/env node
/**
 * Fails when tracked text files contain machine-specific paths, private network
 * details, deployment identities or credential-shaped strings.
 *
 * Only the rule name and location are printed: a finding may be a real secret,
 * so the matched text is never echoed into logs.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));

const ignoredDirectories = new Set([
  ".git",
  ".astro",
  "node_modules",
  "dist",
  "coverage",
  "test-results",
  "playwright-report",
]);
const ignoredFiles = new Set(["pnpm-lock.yaml", "scripts/check-public-docs.mjs"]);
const binaryExtensions = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".avif",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".pdf",
  ".zip",
  ".gz",
  ".mp3",
  ".mp4",
  ".webm",
  ".wasm",
  ".svg",
]);

const rules = [
  {
    name: "machine-specific path",
    pattern: /\b[A-Za-z]:(?:\\|\/)(?:Users|Develop|Projects|Tools|Agents|CachePackage|Soft)(?:\\|\/)/i,
  },
  {
    name: "private IPv4 address",
    pattern:
      /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/,
  },
  {
    name: "internal host or deployment name",
    pattern: /\b(?:server_ali|server_tencent|himi-ssr|himi_node|himiweb)\b/i,
  },
  {
    name: "private key block",
    pattern: /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/,
  },
  {
    name: "GitHub token",
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/,
  },
  {
    name: "OpenAI-style API key",
    pattern: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/,
  },
  {
    name: "AWS access key ID",
    pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
  },
  {
    name: "email address",
    pattern:
      /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.(?:com|net|org|io|dev|cn|me|app|co|email|proton|edu|gov)\b/i,
  },
];

function walk(directory) {
  const result = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignoredDirectories.has(entry.name)) {
        result.push(...walk(resolve(directory, entry.name)));
      }
    } else if (entry.isFile()) {
      result.push(resolve(directory, entry.name));
    }
  }
  return result;
}

function listFiles() {
  try {
    const output = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], {
      cwd: root,
      encoding: "utf8",
    });
    return output.split("\0").filter(Boolean);
  } catch {
    return walk(root);
  }
}

function shouldScan(file) {
  if (!existsSync(file) || !statSync(file).isFile()) return false;
  if (binaryExtensions.has(extname(file).toLowerCase())) return false;
  const portable = relative(root, file).split(sep).join("/");
  if (ignoredFiles.has(portable)) return false;
  return !portable.startsWith("src/generated/");
}

const findings = [];
let scanned = 0;

for (const entry of listFiles()) {
  const file = resolve(root, entry);
  if (!shouldScan(file)) continue;
  scanned += 1;

  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    for (const rule of rules) {
      if (rule.pattern.test(lines[index])) {
        findings.push({
          file: relative(root, file).split(sep).join("/"),
          line: index + 1,
          rule: rule.name,
        });
      }
    }
  }
}

if (findings.length > 0) {
  console.error(`Public documentation check failed with ${findings.length} finding(s):`);
  for (const finding of findings) {
    console.error(`  ${finding.file}:${finding.line} — ${finding.rule}`);
  }
  process.exitCode = 1;
} else {
  console.log(`Public documentation check passed (${scanned} tracked text files scanned).`);
}
