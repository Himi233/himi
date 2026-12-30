/**
 * 过渡期 legacy i18n 的两份内置词典（首版仅 en / zh_CN，S2 重写后删除）。
 *
 * 该模块只由 active-locale.ts 使用（构建时被单语言模块替换），
 * 不要从 @i18n/translation 之外的新层路径导入。
 */
import { en } from "./languages/en.ts";
import { zh_CN } from "./languages/zh_CN.ts";
import { type LocaleName, resolveLocaleName } from "./locale-aliases.ts";
import type { Translation } from "./translation.ts";

const locales: Record<LocaleName, Translation> = {
	en,
	zh_CN,
};

export function getTranslation(lang: string): Translation {
	return locales[resolveLocaleName(lang)];
}
