#!/usr/bin/env node
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildContent, ContentSyncError, DEFAULT_CONTENT_DIR } from "./pipeline.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const GENERATED_DIR = join(REPO_ROOT, "src", "generated", "content");
const PUBLIC_DIR = join(REPO_ROOT, "public");
const USER_CONFIG_FILE = join(REPO_ROOT, "src", "crosscutting", "site", "generated-user-config.ts");
const CONFIG_NAMES = ["site", "profile", "projects", "skills", "music"];

function userConfigSource(result) {
  const overrides = {};
  for (const name of CONFIG_NAMES) {
    const raw = result.generatedFiles.get(`config/${name}.json`);
    if (typeof raw !== "string") {
      throw new ContentSyncError([`缺少配置生成产物 config/${name}.json`]);
    }
    overrides[name] = JSON.parse(raw);
  }
  return [
    "/** 由 scripts/content/sync.mjs 从 himi-content 物化生成；不要手改。 */",
    `export const userConfigOverrides: Readonly<Record<string, unknown>> = ${JSON.stringify(overrides, null, 2)};`,
    `export const userConfigSources: readonly string[] = ${JSON.stringify(CONFIG_NAMES)};`,
    "",
  ].join("\n");
}

const USAGE = `用法: node scripts/content/sync.mjs [选项]

默认：校验 himi-content 并同步到 src/generated/content 与 public/。
  --validate            只校验，不写入任何文件
  --check               校验并比对磁盘产物是否与内容源一致（不写入）；有漂移时退出码 1
  --content-dir <路径>  内容仓目录（默认 ../himi-content；也可用环境变量 CONTENT_DIR）
  --help                显示本说明`;

function toPosix(path) {
  return path.split(sep).join("/");
}

function listDiskFiles(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  const walk = (current) => {
    for (const entry of readdirSync(current).sort()) {
      const full = join(current, entry);
      const stat = lstatSync(full);
      if (stat.isDirectory()) walk(full);
      else if (stat.isFile()) out.push(toPosix(relative(dir, full)));
    }
  };
  walk(dir);
  return out.sort();
}

function parseArgs(argv) {
  let mode = "sync";
  let contentDirArg;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--validate") mode = "validate";
    else if (arg === "--check") mode = "check";
    else if (arg === "--content-dir") {
      contentDirArg = argv[index + 1];
      if (!contentDirArg) throw new ContentSyncError([" --content-dir 需要一个路径"]);
      index += 1;
    } else if (arg === "--help" || arg === "-h") {
      console.log(USAGE);
      process.exit(0);
    } else {
      throw new ContentSyncError([`未知参数: ${arg}\n\n${USAGE}`]);
    }
  }
  return { mode, contentDirArg };
}

function resolveContentDir(contentDirArg) {
  const envDir = process.env.CONTENT_DIR?.trim();
  const raw = contentDirArg ?? (envDir !== undefined && envDir !== "" ? envDir : DEFAULT_CONTENT_DIR);
  return resolve(process.cwd(), raw);
}

function readPreviousManifest() {
  const manifestPath = join(GENERATED_DIR, "manifest.json");
  if (!existsSync(manifestPath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(manifestPath, "utf8"));
    return parsed !== null && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function printSummary(result, contentDir) {
  const { counts, publicFiles } = result.manifest;
  console.log(`[content] 内容源: ${contentDir}`);
  console.log(
    `[content] 校验通过：documents=${counts.documents} skills=${counts.skills} projects=${counts.projects} music=${counts.music} timeline=${counts.timeline} other-empty=${counts.anime + counts.compass + counts.devices + counts.friends + counts.games} publicFiles=${publicFiles.length}`,
  );
}

function compareWithDisk(result, previousManifest) {
  const problems = [];
  if (!existsSync(USER_CONFIG_FILE) || readFileSync(USER_CONFIG_FILE, "utf8") !== userConfigSource(result)) {
    problems.push("缺少或过期: src/crosscutting/site/generated-user-config.ts");
  }
  const diskGenerated = listDiskFiles(GENERATED_DIR);
  for (const rel of [...result.generatedFiles.keys()].sort()) {
    const abs = join(GENERATED_DIR, rel);
    if (!existsSync(abs)) {
      problems.push(`缺少生成文件 src/generated/content/${rel}`);
    } else if (readFileSync(abs, "utf8") !== result.generatedFiles.get(rel)) {
      problems.push(`生成文件内容与内容源不一致: src/generated/content/${rel}`);
    }
  }
  for (const rel of diskGenerated) {
    if (!result.generatedFiles.has(rel)) problems.push(`src/generated/content 中存在非本次产物: ${rel}`);
  }
  for (const [rel, buffer] of result.publicFiles) {
    const abs = join(PUBLIC_DIR, rel);
    if (!existsSync(abs)) problems.push(`缺少静态资源 public/${rel}`);
    else if (!readFileSync(abs).equals(buffer)) problems.push(`静态资源与内容源不一致: public/${rel}`);
  }
  for (const rel of previousManifest?.publicFiles ?? []) {
    if (!result.publicFiles.has(rel) && existsSync(join(PUBLIC_DIR, rel))) {
      problems.push(`残留旧产物: public/${rel}`);
    }
  }
  return problems;
}

function writeOutputs(result, previousManifest) {
  const conflicts = [];
  for (const rel of result.publicFiles.keys()) {
    const abs = join(PUBLIC_DIR, rel);
    const isPrevious = (previousManifest?.publicFiles ?? []).includes(rel);
    if (existsSync(abs) && !isPrevious) {
      conflicts.push(`public/${rel}: 已存在且不是上次同步产物，拒绝覆盖（避免覆盖仓库自有静态文件）`);
    }
  }
  if (conflicts.length > 0) throw new ContentSyncError(conflicts);

  rmSync(GENERATED_DIR, { recursive: true, force: true });
  for (const [rel, text] of result.generatedFiles) {
    const abs = join(GENERATED_DIR, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text, "utf8");
  }
  mkdirSync(dirname(USER_CONFIG_FILE), { recursive: true });
  writeFileSync(USER_CONFIG_FILE, userConfigSource(result), "utf8");
  for (const rel of previousManifest?.publicFiles ?? []) {
    if (!result.publicFiles.has(rel)) {
      const abs = join(PUBLIC_DIR, rel);
      if (existsSync(abs)) rmSync(abs, { force: true });
    }
  }
  for (const [rel, buffer] of result.publicFiles) {
    const abs = join(PUBLIC_DIR, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, buffer);
  }
}

async function main() {
  const { mode, contentDirArg } = parseArgs(process.argv.slice(2));
  const contentDir = resolveContentDir(contentDirArg);
  const result = await buildContent(contentDir);
  printSummary(result, contentDir);

  if (mode === "validate") {
    console.log("[content] --validate：只读校验，未写入文件");
    return;
  }

  if (mode === "check") {
    const problems = compareWithDisk(result, readPreviousManifest());
    if (problems.length > 0) {
      console.error("[content] 产物与内容源不一致：");
      for (const problem of problems) console.error(`  - ${problem}`);
      process.exitCode = 1;
      return;
    }
    console.log("[content] --check：磁盘产物与内容源一致");
    return;
  }

  const previousManifest = readPreviousManifest();
  writeOutputs(result, previousManifest);
  console.log(
    `[content] 已同步：src/generated/content（${result.generatedFiles.size} 文件）与 public（${result.publicFiles.size} 个文件；旧产物清理 ${(previousManifest?.publicFiles ?? []).filter((rel) => !result.publicFiles.has(rel)).length} 项）`,
  );
}

main().catch((error) => {
  if (error instanceof ContentSyncError) {
    console.error("[content] 校验失败：");
    for (const issue of error.issues) console.error(`  - ${issue}`);
  } else {
    console.error(`[content] 同步失败：${error?.stack ?? error}`);
  }
  process.exitCode = 1;
});
