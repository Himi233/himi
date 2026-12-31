/**
 * 旧主题词汇兼容 API：`i18n(key)` 用站点配置语言（当前语言不随请求切换）。
 * `@i18n/*` 别名与新分层共用 src/crosscutting/i18n 的同一套词典；
 * 新分层代码使用 index.ts 的 `translate(locale, key)`。
 */
import { getActiveTranslation, getFallbackTranslation } from "./active-locale.ts";
import type I18nKey from "./i18nKey.ts";

export type Translation = Readonly<Record<`${I18nKey}`, string>>;

export function i18n(key: I18nKey): string {
  return getActiveTranslation()[key] ?? getFallbackTranslation(key);
}
