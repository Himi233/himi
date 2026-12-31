/**
 * 过渡期 legacy i18n 的活动语言字典。
 *
 * 语言读取自生成内容的 site 配置；`astro build` 时集成会用只导入配置语言的模块
 * 替换本文件（见 build/integration/vite/active-locale.ts），首版只保留 en 与 zh_CN 两份。
 */
import { getSiteLanguage } from "../../content/site-language.ts";
import { en } from "./languages/en.ts";
import { getTranslation } from "./locales.ts";
import type { Translation } from "./translation.ts";

export function getActiveTranslation(): Translation {
	return getTranslation(getSiteLanguage());
}

export function getFallbackTranslation(key: keyof Translation): string {
	return en[key] ?? key;
}
