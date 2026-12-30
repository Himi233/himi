import { createHash } from "node:crypto";
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parse as parseYaml } from "yaml";

export const DEFAULT_CONTENT_DIR = "../himi-content";

/** 新 himi 支持的配置源（himi-content/config/ 下的文件名）。 */
export const CONFIG_SOURCES = {
  site: "site.yaml",
  profile: "profile.yaml",
  projects: "projects.yaml",
  skills: "skills.yaml",
  music: "music.yaml",
};
export const FOOTER_SOURCE = "footer.html";
const ALLOWED_CONFIG_ENTRIES = new Set([...Object.values(CONFIG_SOURCES), FOOTER_SOURCE, "README.md"]);

/** 数据源（himi-content/data/*.ts）；由 Node 26 类型剥离加载后序列化为 JSON。 */
export const DATA_SOURCES = [
  { file: "skills.ts", exportName: "skillsData", key: "skills", kind: "skills" },
  { file: "projects.ts", exportName: "projectsData", key: "projects", kind: "projects" },
  { file: "music.ts", exportName: "musicTracks", key: "music", kind: "music" },
  { file: "timeline.ts", exportName: "timelineData", key: "timeline", kind: "timeline" },
  { file: "anime.ts", exportName: "animeData", key: "anime", kind: "any" },
  { file: "compass.ts", exportName: "compassData", key: "compass", kind: "any" },
  { file: "devices.ts", exportName: "devicesData", key: "devices", kind: "any" },
  { file: "friends.ts", exportName: "friendsData", key: "friends", kind: "any" },
  { file: "games.ts", exportName: "gamesData", key: "games", kind: "any" },
];

export const REQUIRED_DOCUMENT = "spec/about.md";

const DEFAULT_CONFIG = {
  site: {
    site: "https://himi.net.cn/",
    base: "/",
    title: "Himi",
    filingTitle: "",
    subtitle: "氷の向こう",
    lang: "zh_CN",
    themeColor: { hue: 240 },
    ogImage: "",
    favicon: [],
    banner: { homeText: { title: "Himi", subtitle: ["氷の向こう"] } },
  },
  profile: { avatar: "", name: "Himi", bio: "", links: [] },
  projects: { categories: [] },
  skills: { categories: [] },
  music: { enable: false, provider: "local" },
  footer: { html: "" },
};

export class ContentSyncError extends Error {
  constructor(issues) {
    super(issues.join("\n"));
    this.name = "ContentSyncError";
    this.issues = issues;
  }
}

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toPosix(path) {
  return path.split(sep).join("/");
}

/** 列出目录下所有普通文件（跳过点文件与 Thumbs.db），返回按 posix 相对路径排序的列表。 */
export function listFiles(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  const walk = (current) => {
    for (const entry of readdirSync(current).sort()) {
      if (entry.startsWith(".") || entry === "Thumbs.db") continue;
      const full = join(current, entry);
      const stat = lstatSync(full);
      if (stat.isDirectory()) walk(full);
      else if (stat.isFile()) out.push(toPosix(relative(dir, full)));
    }
  };
  walk(dir);
  return out.sort();
}

function clone(value) {
  return structuredClone(value);
}

function deepMerge(base, override) {
  if (!isPlainObject(base) || !isPlainObject(override)) return clone(override);
  const result = clone(base);
  for (const [key, value] of Object.entries(override)) {
    result[key] = isPlainObject(value) && isPlainObject(result[key]) ? deepMerge(result[key], value) : clone(value);
  }
  return result;
}

function checkKeys(value, allowed, where, errors) {
  if (!isPlainObject(value)) return;
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      errors.push(`${where}.${key}: 不支持的配置键（支持：${allowed.join(", ")}）`);
    }
  }
}

function expectString(value, where, errors, { nonEmpty = false } = {}) {
  if (typeof value !== "string") {
    errors.push(`${where}: 应为字符串`);
    return;
  }
  if (nonEmpty && value.trim() === "") errors.push(`${where}: 不能为空`);
}

function optionalString(value, where, errors) {
  if (value !== undefined) expectString(value, where, errors);
}

function expectObject(value, where, errors) {
  if (!isPlainObject(value)) {
    errors.push(`${where}: 应为对象`);
    return false;
  }
  return true;
}

function expectArray(value, where, errors) {
  if (!Array.isArray(value)) {
    errors.push(`${where}: 应为数组`);
    return false;
  }
  return true;
}

function expectBoolean(value, where, errors) {
  if (typeof value !== "boolean") errors.push(`${where}: 应为布尔值`);
}

function validateThemeColor(value, errors) {
  if (!expectObject(value, "site.themeColor", errors)) return;
  checkKeys(value, ["hue"], "site.themeColor", errors);
  if (typeof value.hue !== "number" || !Number.isInteger(value.hue) || value.hue < 0 || value.hue > 360) {
    errors.push("site.themeColor.hue: 应为 0–360 的整数");
  }
}

function validateFavicon(value, errors) {
  if (!expectArray(value, "site.favicon", errors)) return;
  value.forEach((item, index) => {
    const where = `site.favicon[${index}]`;
    if (!expectObject(item, where, errors)) return;
    checkKeys(item, ["src", "sizes", "type", "rel"], where, errors);
    expectString(item.src, `${where}.src`, errors, { nonEmpty: true });
    expectString(item.sizes, `${where}.sizes`, errors);
    optionalString(item.type, `${where}.type`, errors);
    optionalString(item.rel, `${where}.rel`, errors);
  });
}

function validateBanner(value, errors) {
  if (!expectObject(value, "site.banner", errors)) return;
  checkKeys(value, ["homeText", "images"], "site.banner", errors);
  if (value.homeText !== undefined) {
    if (!expectObject(value.homeText, "site.banner.homeText", errors)) return;
    checkKeys(value.homeText, ["title", "subtitle"], "site.banner.homeText", errors);
    expectString(value.homeText.title, "site.banner.homeText.title", errors);
    if (expectArray(value.homeText.subtitle, "site.banner.homeText.subtitle", errors)) {
      value.homeText.subtitle.forEach((line, index) => {
        expectString(line, `site.banner.homeText.subtitle[${index}]`, errors);
      });
    }
  }
  if (value.images !== undefined) {
    if (!expectObject(value.images, "site.banner.images", errors)) return;
    checkKeys(value.images, ["desktop", "mobile"], "site.banner.images", errors);
    optionalString(value.images.desktop, "site.banner.images.desktop", errors);
    optionalString(value.images.mobile, "site.banner.images.mobile", errors);
  }
}

function validateSite(value, errors) {
  if (!expectObject(value, "site", errors)) return;
  checkKeys(
    value,
    ["site", "base", "title", "filingTitle", "subtitle", "lang", "themeColor", "ogImage", "favicon", "banner"],
    "site",
    errors,
  );
  if (typeof value.site !== "string" || !/^https?:\/\//.test(value.site)) {
    errors.push("site.site: 应为 http(s) URL");
  } else {
    try {
      new URL(value.site);
    } catch {
      errors.push("site.site: 不是合法 URL");
    }
  }
  if (typeof value.base !== "string" || !value.base.startsWith("/") || !value.base.endsWith("/")) {
    errors.push("site.base: 应以 / 开头并以 / 结尾");
  }
  expectString(value.title, "site.title", errors, { nonEmpty: true });
  expectString(value.filingTitle, "site.filingTitle", errors);
  expectString(value.subtitle, "site.subtitle", errors);
  expectString(value.lang, "site.lang", errors, { nonEmpty: true });
  optionalString(value.ogImage, "site.ogImage", errors);
  validateThemeColor(value.themeColor, errors);
  validateFavicon(value.favicon, errors);
  validateBanner(value.banner, errors);
}

function validateProfile(value, errors) {
  if (!expectObject(value, "profile", errors)) return;
  checkKeys(value, ["avatar", "name", "bio", "links"], "profile", errors);
  expectString(value.avatar, "profile.avatar", errors);
  expectString(value.name, "profile.name", errors, { nonEmpty: true });
  expectString(value.bio, "profile.bio", errors);
  if (!expectArray(value.links, "profile.links", errors)) return;
  value.links.forEach((link, index) => {
    const where = `profile.links[${index}]`;
    if (!expectObject(link, where, errors)) return;
    checkKeys(link, ["name", "icon", "url"], where, errors);
    expectString(link.name, `${where}.name`, errors, { nonEmpty: true });
    expectString(link.url, `${where}.url`, errors, { nonEmpty: true });
    optionalString(link.icon, `${where}.icon`, errors);
  });
}

function validateCategories(value, where, errors) {
  if (!expectObject(value, where, errors)) return;
  checkKeys(value, ["categories"], where, errors);
  if (!expectArray(value.categories, `${where}.categories`, errors)) return;
  const seen = new Set();
  value.categories.forEach((category, index) => {
    const itemPath = `${where}.categories[${index}]`;
    if (!expectObject(category, itemPath, errors)) return;
    checkKeys(category, ["key", "label", "icon"], itemPath, errors);
    expectString(category.key, `${itemPath}.key`, errors, { nonEmpty: true });
    expectString(category.label, `${itemPath}.label`, errors, { nonEmpty: true });
    optionalString(category.icon, `${itemPath}.icon`, errors);
    if (typeof category.key === "string") {
      if (seen.has(category.key)) errors.push(`${itemPath}.key: 重复的分类 key "${category.key}"`);
      seen.add(category.key);
    }
  });
}

function validateMusicConfig(value, errors) {
  if (!expectObject(value, "music", errors)) return;
  checkKeys(value, ["enable", "provider"], "music", errors);
  expectBoolean(value.enable, "music.enable", errors);
  if (value.provider !== "local") errors.push('music.provider: 目前仅支持 "local"');
}

function validateItem(item, where, allowedKeys, errors) {
  if (!expectObject(item, where, errors)) return false;
  checkKeys(item, allowedKeys, where, errors);
  return true;
}

function checkCategoryReference(data, categories, dataWhere, errors) {
  if (data.length === 0) return;
  const keys = new Set(categories.map((category) => category.key));
  if (keys.size === 0) {
    errors.push(`${dataWhere}: 数据非空，但对应配置（config/${dataWhere.split("/")[1] ?? "?"}）未定义 categories`);
    return;
  }
  data.forEach((item, index) => {
    if (typeof item.category === "string" && !keys.has(item.category)) {
      errors.push(`${dataWhere}[${index}].category: 未在配置的 categories 中定义 ("${item.category}")`);
    }
  });
}

function validateSkillsData(rows, errors, configCategories) {
  const seen = new Set();
  rows.forEach((item, index) => {
    const where = `data/skills.ts[${index}]`;
    if (!validateItem(item, where, ["name", "description", "icon", "category", "level"], errors)) return;
    expectString(item.name, `${where}.name`, errors, { nonEmpty: true });
    expectString(item.description, `${where}.description`, errors);
    expectString(item.icon, `${where}.icon`, errors, { nonEmpty: true });
    expectString(item.category, `${where}.category`, errors, { nonEmpty: true });
    optionalString(item.level, `${where}.level`, errors);
    if (typeof item.name === "string") {
      if (seen.has(item.name)) errors.push(`${where}.name: 重复的技能名 "${item.name}"`);
      seen.add(item.name);
    }
  });
  checkCategoryReference(rows, configCategories, "data/skills.ts", errors);
}

function validateProjectsData(rows, errors, configCategories) {
  const seen = new Set();
  rows.forEach((item, index) => {
    const where = `data/projects.ts[${index}]`;
    if (
      !validateItem(
        item,
        where,
        ["key", "title", "summary", "category", "phase", "technologies", "icon", "featured", "website", "year"],
        errors,
      )
    )
      return;
    for (const field of ["key", "title", "summary", "category", "phase"]) {
      expectString(item[field], `${where}.${field}`, errors, { nonEmpty: true });
    }
    if (expectArray(item.technologies, `${where}.technologies`, errors)) {
      item.technologies.forEach((tech, techIndex) => {
        expectString(tech, `${where}.technologies[${techIndex}]`, errors, { nonEmpty: true });
      });
    }
    optionalString(item.icon, `${where}.icon`, errors);
    optionalString(item.website, `${where}.website`, errors);
    optionalString(item.year, `${where}.year`, errors);
    if (item.featured !== undefined) expectBoolean(item.featured, `${where}.featured`, errors);
    if (typeof item.key === "string") {
      if (seen.has(item.key)) errors.push(`${where}.key: 重复的项目 key "${item.key}"`);
      seen.add(item.key);
    }
  });
  checkCategoryReference(rows, configCategories, "data/projects.ts", errors);
}

function validateMusicData(rows, errors) {
  const seen = new Set();
  rows.forEach((item, index) => {
    const where = `data/music.ts[${index}]`;
    if (!validateItem(item, where, ["id", "title", "artist", "cover", "source", "duration"], errors)) return;
    for (const field of ["id", "title", "source"])
      expectString(item[field], `${where}.${field}`, errors, { nonEmpty: true });
    optionalString(item.artist, `${where}.artist`, errors);
    optionalString(item.cover, `${where}.cover`, errors);
    if (
      item.duration !== undefined &&
      (typeof item.duration !== "number" || !Number.isFinite(item.duration) || item.duration <= 0)
    ) {
      errors.push(`${where}.duration: 应为正数（秒）`);
    }
    if (typeof item.id === "string") {
      if (seen.has(item.id)) errors.push(`${where}.id: 重复的曲目 id "${item.id}"`);
      seen.add(item.id);
    }
  });
}

function validateTimelineData(rows, errors) {
  rows.forEach((item, index) => {
    const where = `data/timeline.ts[${index}]`;
    if (
      !validateItem(
        item,
        where,
        ["title", "date", "category", "subtitle", "description", "highlights", "tags", "links", "icon", "featured"],
        errors,
      )
    )
      return;
    for (const field of ["title", "date", "category", "description"])
      expectString(item[field], `${where}.${field}`, errors, { nonEmpty: true });
    optionalString(item.subtitle, `${where}.subtitle`, errors);
    optionalString(item.icon, `${where}.icon`, errors);
    if (item.featured !== undefined) expectBoolean(item.featured, `${where}.featured`, errors);
    for (const listField of ["highlights", "tags"]) {
      if (item[listField] === undefined) continue;
      if (expectArray(item[listField], `${where}.${listField}`, errors)) {
        item[listField].forEach((entry, entryIndex) => {
          expectString(entry, `${where}.${listField}[${entryIndex}]`, errors);
        });
      }
    }
    if (item.links === undefined) return;
    if (!expectArray(item.links, `${where}.links`, errors)) return;
    item.links.forEach((link, linkIndex) => {
      const linkPath = `${where}.links[${linkIndex}]`;
      if (!expectObject(link, linkPath, errors)) return;
      checkKeys(link, ["label", "url", "icon"], linkPath, errors);
      expectString(link.label, `${linkPath}.label`, errors, { nonEmpty: true });
      expectString(link.url, `${linkPath}.url`, errors, { nonEmpty: true });
      optionalString(link.icon, `${linkPath}.icon`, errors);
    });
  });
}

function validateGenericData(rows, key, errors) {
  rows.forEach((item, index) => {
    if (!isPlainObject(item)) errors.push(`data/${key}.ts[${index}]: 应为对象`);
  });
}

function validateDataShape(kind, rows, errors, config) {
  if (kind === "skills") validateSkillsData(rows, errors, config.skills.categories);
  else if (kind === "projects") validateProjectsData(rows, errors, config.projects.categories);
  else if (kind === "music") validateMusicData(rows, errors);
  else if (kind === "timeline") validateTimelineData(rows, errors);
  else validateGenericData(rows, kind, errors);
}

function serializeJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function readConfigs(contentDir, errors, config) {
  const configDir = join(contentDir, "config");
  if (!existsSync(configDir)) {
    errors.push("config/: 目录不存在");
    return;
  }
  for (const entry of readdirSync(configDir).sort()) {
    if (entry.startsWith(".") || entry === "Thumbs.db") continue;
    if (!ALLOWED_CONFIG_ENTRIES.has(entry)) {
      errors.push(`config/${entry}: 新 himi 不支持的配置文件（支持：${[...ALLOWED_CONFIG_ENTRIES].join(", ")}）`);
    }
  }
  for (const [key, filename] of Object.entries(CONFIG_SOURCES)) {
    const file = join(configDir, filename);
    let parsed = {};
    if (existsSync(file)) {
      let document;
      try {
        document = parseYaml(readFileSync(file, "utf8"));
      } catch (error) {
        errors.push(`config/${filename}: YAML 解析失败（${error.message}）`);
        continue;
      }
      if (document !== null && document !== undefined) {
        if (!isPlainObject(document)) {
          errors.push(`config/${filename}: 顶层应为映射（对象）`);
          continue;
        }
        parsed = document;
      }
    }
    config[key] = deepMerge(DEFAULT_CONFIG[key], parsed);
  }
  const footerFile = join(configDir, FOOTER_SOURCE);
  config.footer = { html: existsSync(footerFile) ? readFileSync(footerFile, "utf8").replace(/\r\n?/g, "\n") : "" };
}

async function loadData(contentDir, config, errors) {
  const dataDir = join(contentDir, "data");
  if (!existsSync(dataDir)) errors.push("data/: 目录不存在");
  const data = {};
  for (const source of DATA_SOURCES) {
    const file = join(dataDir, source.file);
    if (!existsSync(file)) {
      errors.push(`data/${source.file}: 文件不存在`);
      continue;
    }
    let module;
    try {
      const url = `${pathToFileURL(file).href}?v=${lstatSync(file).mtimeMs}`;
      module = await import(url);
    } catch (error) {
      errors.push(`data/${source.file}: 无法加载（需要 Node 26 可擦除 TS 语法）：${error.message}`);
      continue;
    }
    const exported = module[source.exportName];
    if (!Array.isArray(exported)) {
      errors.push(`data/${source.file}: 缺少数组导出 ${source.exportName}`);
      continue;
    }
    validateDataShape(source.kind, exported, errors, config);
    data[source.key] = exported;
  }
  return data;
}

/**
 * 读取 himi-content 并生成物化产物（内存中，不写盘）。
 * 返回 { generatedFiles: Map<相对 src/generated/content 的路径, 字符串>, publicFiles: Map<相对 public 的路径, Buffer>, manifest }。
 */
export async function buildContent(contentDir) {
  const sourceDir = contentDir;
  if (!existsSync(sourceDir)) {
    throw new ContentSyncError([`CONTENT_DIR 不存在: ${sourceDir}`]);
  }
  const errors = [];
  const config = {};
  readConfigs(sourceDir, errors, config);

  // 配置校验（即使其它源有错也一并报告，便于一次修完）
  const configErrors = [];
  validateSite(config.site, configErrors);
  validateProfile(config.profile, configErrors);
  validateCategories(config.projects, "projects", configErrors);
  validateCategories(config.skills, "skills", configErrors);
  validateMusicConfig(config.music, configErrors);
  if (typeof config.footer?.html !== "string") configErrors.push("footer.html: 读取失败");
  errors.push(...configErrors);

  const configValid = configErrors.length === 0;
  const data = await loadData(
    sourceDir,
    configValid ? config : { projects: { categories: [] }, skills: { categories: [] } },
    errors,
  );
  if (!configValid) {
    // 数据校验在配置无效时跳过 category 交叉检查，仅校验形状（上面已用空配置执行，可能产生空 categories 误报，这里清掉）
    for (let index = errors.length - 1; index >= 0; index--) {
      if (errors[index].includes("未定义 categories") || errors[index].includes("未在配置的 categories 中定义"))
        errors.splice(index, 1);
    }
  }

  const contentDirPath = join(sourceDir, "content");
  if (!existsSync(contentDirPath)) errors.push("content/: 目录不存在");

  const documents = {};
  const publicFiles = new Map();
  const addPublic = (rel, buffer, origin) => {
    if (rel === "" || rel.startsWith("/") || rel.split("/").includes("..")) {
      errors.push(`${origin}: 非法输出路径 ${rel}`);
      return;
    }
    if (publicFiles.has(rel)) {
      errors.push(`public/${rel}: 多个来源映射到同一路径（${origin}）`);
      return;
    }
    publicFiles.set(rel, buffer);
  };

  for (const rel of listFiles(join(sourceDir, "public"))) {
    addPublic(rel, readFileSync(join(sourceDir, "public", rel)), `public/${rel}`);
  }
  for (const rel of listFiles(join(sourceDir, "assets"))) {
    addPublic(`assets/${rel}`, readFileSync(join(sourceDir, "assets", rel)), `assets/${rel}`);
  }
  for (const rel of listFiles(contentDirPath)) {
    const full = join(contentDirPath, rel);
    if (rel.endsWith(".md")) {
      const text = readFileSync(full, "utf8").replace(/\r\n?/g, "\n");
      documents[rel] = text;
    } else {
      addPublic(`content/${rel}`, readFileSync(full), `content/${rel}`);
    }
  }
  if (!documents[REQUIRED_DOCUMENT]) errors.push(`content/${REQUIRED_DOCUMENT}: 必需页面正文缺失`);

  if (errors.length > 0) throw new ContentSyncError(errors);

  // 源摘要（仅消费的源文件；不含 README 与点文件）
  const hash = createHash("sha256");
  const sourceFiles = [
    ...Object.values(CONFIG_SOURCES)
      .filter((name) => existsSync(join(sourceDir, "config", name)))
      .map((name) => `config/${name}`),
    ...(existsSync(join(sourceDir, "config", FOOTER_SOURCE)) ? [`config/${FOOTER_SOURCE}`] : []),
    ...DATA_SOURCES.filter((source) => existsSync(join(sourceDir, "data", source.file))).map(
      (source) => `data/${source.file}`,
    ),
    ...listFiles(contentDirPath).map((rel) => `content/${rel}`),
    ...listFiles(join(sourceDir, "assets")).map((rel) => `assets/${rel}`),
    ...listFiles(join(sourceDir, "public")).map((rel) => `public/${rel}`),
  ].sort();
  for (const rel of sourceFiles) {
    hash.update(`${rel}\0`);
    hash.update(readFileSync(join(sourceDir, rel)));
    hash.update("\0");
  }

  const counts = { documents: Object.keys(documents).length };
  for (const source of DATA_SOURCES) counts[source.key] = data[source.key].length;

  const publicList = [...publicFiles.keys()].sort();
  const manifest = {
    schemaVersion: 1,
    source: "himi-content",
    sourceDigest: `sha256:${hash.digest("hex")}`,
    counts,
    configFiles: [...Object.keys(CONFIG_SOURCES), "footer"].map((key) => `config/${key}.json`).sort(),
    dataFiles: DATA_SOURCES.map((source) => `data/${source.key}.json`).sort(),
    publicFiles: publicList,
  };

  const generatedFiles = new Map();
  for (const key of Object.keys(CONFIG_SOURCES)) generatedFiles.set(`config/${key}.json`, serializeJson(config[key]));
  generatedFiles.set("config/footer.json", serializeJson(config.footer));
  for (const source of DATA_SOURCES) generatedFiles.set(`data/${source.key}.json`, serializeJson(data[source.key]));
  generatedFiles.set("documents.json", serializeJson(documents));
  generatedFiles.set("manifest.json", serializeJson(manifest));

  return { generatedFiles, publicFiles, manifest };
}
