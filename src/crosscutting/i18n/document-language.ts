import type { Locale } from "./index";

/** 文档 `lang` 默认跟随请求 locale；显式覆盖只用于需要独立声明语言的页面。 */
export function documentLanguage(locale: Locale, override?: string): string {
  return (override ?? locale).replace("_", "-");
}
