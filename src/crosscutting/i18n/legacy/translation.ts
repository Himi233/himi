/**
 * 过渡期 legacy i18n：仅服务尚未迁移的旧主题组件（@i18n/* 别名指向本目录）。
 * 新分层代码使用 src/crosscutting/i18n/index.ts 的双语字典；
 * 语言来自生成内容 site.yaml，避免导入旧主题 siteConfig / i18nConfig。
 */
import {
	getActiveTranslation,
	getFallbackTranslation,
} from "./active-locale.ts";
import type I18nKey from "./i18nKey.ts";

export type Translation = {
	[K in I18nKey]: string;
};

export function i18n(key: I18nKey): string {
	return getActiveTranslation()[key] ?? getFallbackTranslation(key);
}
