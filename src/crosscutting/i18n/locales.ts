/**
 * 站点语言别名到统一词典的映射（只含 en / zh-CN 两份词典）。
 *
 * 该模块只由 active-locale.ts 使用（构建时被单语言模块替换）。
 */
import { en } from "./dictionaries/en.ts";
import { zhCN } from "./dictionaries/zh-CN.ts";
import { type LocaleName, resolveLocaleName } from "./locale-aliases.ts";
import type { Translation } from "./translation.ts";

const locales: Record<LocaleName, Translation> = {
  en,
  zh_CN: zhCN,
};

export function getTranslation(lang: string): Translation {
  return locales[resolveLocaleName(lang)];
}
