/**
 * 兼容 `i18n(key)` 的活动语言字典（旧主题组件仍使用该 API）。
 *
 * 语言读取自生成内容的 site 配置；`astro build` 时集成用只导入配置语言的模块
 * 替换本文件（见 build/integration/vite/active-locale.ts），只保留 en 与 zh-CN 两份。
 * 新分层代码请使用 index.ts 的 `translate(locale, key)`，按请求显式传入 locale。
 */
import { getSiteLanguage } from "../content/site-language.ts";
import { en } from "./dictionaries/en.ts";
import { getTranslation } from "./locales.ts";
import type { Translation } from "./translation.ts";

export function getActiveTranslation(): Translation {
  return getTranslation(getSiteLanguage());
}

export function getFallbackTranslation(key: keyof Translation): string {
  return en[key] ?? key;
}
