#!/usr/bin/env node
/**
 * 主题兼容层同步（restore-theme）：himi-content → 旧主题约定的物化目录。
 * 只做物化，不修改内容源；源仍是 himi-content，产物不手改。
 * 产出：src/crosscutting/site/generated-user-config.ts、src/data/*.ts、src/content/**、src/assets/images/**、src/crosscutting/config/legacy/FooterConfig.html
 * 主题字体 src/assets/fonts/** 属于主题自带资产，不在此脚本清理范围内。
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CONTENT_DIR = resolve(ROOT, process.env.CONTENT_DIR ?? "../himi-content");

if (!existsSync(CONTENT_DIR)) {
  console.error(`[theme] 内容源不存在: ${CONTENT_DIR}`);
  process.exit(1);
}

const CONFIG_FILES = ["site.yaml", "profile.yaml", "projects.yaml", "skills.yaml", "music.yaml"];
const overrides = {};
const sources = [];
for (const file of CONFIG_FILES) {
  const full = join(CONTENT_DIR, "config", file);
  if (!existsSync(full)) continue;
  const parsed = parse(readFileSync(full, "utf8"));
  overrides[file.replace(/\.yaml$/, "")] = parsed ?? {};
  sources.push(`config/${file}`);
}

const userConfig = [
  "/** 由 scripts/theme/sync.mjs 从 himi-content 物化生成；不要手改。 */",
  `export const userConfigOverrides: Readonly<Record<string, unknown>> = ${JSON.stringify(overrides, null, 2)};`,
  `export const userConfigSources: readonly string[] = ${JSON.stringify(sources, null, 2)};`,
  "",
].join("\n");
const userConfigTarget = join(ROOT, "src", "crosscutting", "site", "generated-user-config.ts");
mkdirSync(dirname(userConfigTarget), { recursive: true });
writeFileSync(userConfigTarget, userConfig, "utf8");

const dataSrc = join(CONTENT_DIR, "data");
const dataDst = join(ROOT, "src", "data");
rmSync(dataDst, { recursive: true, force: true });
mkdirSync(dataDst, { recursive: true });
let dataCount = 0;
if (existsSync(dataSrc)) {
  for (const name of readdirSync(dataSrc)) {
    if (!name.endsWith(".ts")) continue;
    cpSync(join(dataSrc, name), join(dataDst, name));
    dataCount += 1;
  }
}

const contentTarget = join(ROOT, "src", "content");
rmSync(contentTarget, { recursive: true, force: true });
mkdirSync(contentTarget, { recursive: true });
const contentSource = join(CONTENT_DIR, "content");
if (existsSync(contentSource)) cpSync(contentSource, contentTarget, { recursive: true });

// 只物化内容仓的图片资产；主题字体保存在 src/assets/fonts/，不属于内容仓。
const imagesTarget = join(ROOT, "src", "assets", "images");
rmSync(imagesTarget, { recursive: true, force: true });
mkdirSync(imagesTarget, { recursive: true });
const imagesSource = join(CONTENT_DIR, "assets", "images");
if (existsSync(imagesSource)) cpSync(imagesSource, imagesTarget, { recursive: true });

const footer = join(CONTENT_DIR, "config", "footer.html");
if (existsSync(footer)) {
  const target = join(ROOT, "src", "crosscutting", "config", "legacy", "FooterConfig.html");
  mkdirSync(dirname(target), { recursive: true });
  cpSync(footer, target);
}

console.log(
  `[theme] 已物化：user-config(${sources.length} 域)、data(${dataCount} 文件)、content、images、footer → src/`,
);
