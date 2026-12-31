#!/usr/bin/env node
/**
 * 构建期图片静态化。
 *
 * 背景：全站 SSR 后 `astro:assets` 的 `<Image>` / `<Picture>` / `getImage()` 会把图片
 * 输出为 `/_image?href=...`，每个尺寸/格式都回到 Node 现场转码。这里在构建前用 sharp
 * 预生成多宽度 WebP/AVIF，输出到 `public/media/images/**`（由 Nginx/静态服务器直出），
 * 源图来自内容同步物化的 `public/assets/images/**`；同时写入 `src/generated/images/manifest.ts`，供 `src/shared/ui/media/static-images.ts` 组装
 * `<picture>` 的 srcset，运行时不再产生 `/_image` 请求。
 *
 * 产物不入库（见 .gitignore）。宽度档位与各消费组件请求的 widths 对齐。
 */
import { createHash } from "node:crypto";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SOURCE_DIR = path.join(ROOT, "public", "assets", "images");
const OUTPUT_DIR = path.join(ROOT, "public", "media", "images");
const MANIFEST_FILE = path.join(ROOT, "src", "generated", "images", "manifest.ts");
const URL_PREFIX = "/media/images";

const SOURCE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".avif"]);

/** 各目录来源的宽度档位与格式（与组件请求的 widths 对齐）。 */
const PROFILES = [
  { match: /^og\//, skip: true },
  { match: /^banner\/desktop\//, widths: [1280, 1600, 1920], avif: true, webpQuality: 68 },
  { match: /^banner\/mobile\//, widths: [640, 828, 1080], avif: true, webpQuality: 68 },
  { match: /^music\//, widths: [64, 128], avif: false, webpQuality: 68 },
  { match: /^himi-avatar\./, widths: [128, 256, 384, 512], avif: false, webpQuality: 72 },
  { match: /^post\//, widths: [320, 480, 640], avif: true, webpQuality: 68 },
];
const DEFAULT_PROFILE = { widths: [320, 480, 640], avif: true, webpQuality: 68 };
const AVIF_QUALITY = 55;

export async function listImages(dir, prefix = "") {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    // 公共仓 CI 使用不含图片资产的最小内容夹具；缺目录等价于没有待生成的图片。
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return [];
    throw error;
  }
  const files = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...(await listImages(path.join(dir, entry.name), rel)));
    } else if (SOURCE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      files.push(rel);
    }
  }
  return files;
}

function resolveWidths(originalWidth, requested) {
  const widths = requested.filter((width) => width <= originalWidth);
  if (!widths.length) widths.push(originalWidth);
  return [...new Set(widths)].sort((a, b) => a - b);
}

function hash8(buffer) {
  return createHash("sha256").update(buffer).digest("hex").slice(0, 8);
}

async function buildOne(rel, profile) {
  const sourceFile = path.join(SOURCE_DIR, ...rel.split("/"));
  const meta = await sharp(sourceFile).metadata();
  if (!meta.width || !meta.height) throw new Error(`[images] cannot read dimensions: ${rel}`);
  const originalWidth = meta.width;
  const originalHeight = meta.height;
  const widths = resolveWidths(originalWidth, profile.widths);
  const baseName = path.posix.basename(rel).replace(/\.[^.]+$/, "");
  const outDir = path.join(OUTPUT_DIR, ...path.posix.dirname(rel).split("/"));
  await mkdir(outDir, { recursive: true });

  const emit = async (format, width, options) => {
    const height = Math.max(1, Math.round((originalHeight * width) / originalWidth));
    const buffer = await sharp(sourceFile)
      .resize({ width, height, fit: "fill", withoutEnlargement: true })
      [format](options)
      .toBuffer();
    const hash = hash8(buffer);
    const fileName = `${baseName}-${width}w.${hash}.${format}`;
    await writeFile(path.join(outDir, fileName), buffer);
    const url = `${URL_PREFIX}/${path.posix.dirname(rel) === "." ? "" : `${path.posix.dirname(rel)}/`}${fileName}`;
    return { width, height, url };
  };

  const webp = await Promise.all(widths.map((width) => emit("webp", width, { quality: profile.webpQuality })));
  const avif = profile.avif
    ? await Promise.all(widths.map((width) => emit("avif", width, { quality: AVIF_QUALITY })))
    : [];
  return {
    key: `assets/images/${rel}`,
    entry: { width: originalWidth, height: originalHeight, webp, avif },
  };
}

async function main() {
  await rm(OUTPUT_DIR, { recursive: true, force: true });
  await mkdir(OUTPUT_DIR, { recursive: true });
  await mkdir(path.dirname(MANIFEST_FILE), { recursive: true });

  const files = await listImages(SOURCE_DIR);
  const images = {};
  let outputCount = 0;
  for (const rel of files) {
    const profile = PROFILES.find((candidate) => candidate.match.test(rel)) ?? DEFAULT_PROFILE;
    if (profile.skip) continue;
    const { key, entry } = await buildOne(rel, profile);
    images[key] = entry;
    outputCount += entry.webp.length + entry.avif.length;
  }

  const sortedKeys = Object.keys(images).sort();
  const sortedImages = Object.fromEntries(sortedKeys.map((key) => [key, images[key]]));
  const manifestSource = [
    "// 由 scripts/images/build-static-images.mjs 生成，不手改、不入库。",
    "",
    `const manifest = ${JSON.stringify({ version: 1, images: sortedImages }, null, 4)};`,
    "",
    "export default manifest;",
    "",
  ].join("\n");
  await writeFile(MANIFEST_FILE, manifestSource, "utf8");
  console.log(
    `[images] ${sortedKeys.length} sources -> ${outputCount} files -> public/media/images (manifest ${path.relative(ROOT, MANIFEST_FILE)})`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main();
}
