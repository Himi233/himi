import { en } from "./dictionaries/en";
import { zhCN } from "./dictionaries/zh-CN";

export const LOCALES = ["zh-CN", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "zh-CN";

export type TranslationKey = keyof typeof zhCN;
type Dictionary = Readonly<Record<TranslationKey, string>>;

const dictionaries: Record<Locale, Dictionary> = {
  "zh-CN": zhCN,
  en,
};

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** 读取文案；缺失键回退到默认语言，再回退为键名本身（便于测试发现漏配）。 */
export function translate(locale: Locale, key: TranslationKey): string {
  return dictionaries[locale]?.[key] ?? dictionaries[DEFAULT_LOCALE][key] ?? key;
}

export function translator(locale: Locale): (key: TranslationKey) => string {
  return (key) => translate(locale, key);
}

interface LanguageCandidate {
  readonly tag: string;
  readonly weight: number;
}

function parseAcceptLanguage(header: string): LanguageCandidate[] {
  return header
    .split(",")
    .map((part) => {
      const [rawTag, ...params] = part.trim().split(";");
      const tag = (rawTag ?? "").trim().toLowerCase();
      const qParam = params.map((param) => param.trim()).find((param) => param.startsWith("q="));
      const parsedWeight = qParam === undefined ? 1 : Number(qParam.slice(2));
      return { tag, weight: Number.isFinite(parsedWeight) ? parsedWeight : 0 };
    })
    .filter((candidate) => candidate.tag !== "" && candidate.weight > 0)
    .sort((left, right) => right.weight - left.weight);
}

/**
 * 首版只有 zh-CN / en 两种语言：Accept-Language 中 zh* 归到 zh-CN，en* 归到 en，
 * 其余与缺省值回退到 zh-CN。
 */
export function detectLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  for (const candidate of parseAcceptLanguage(acceptLanguage)) {
    if (candidate.tag === "zh-cn" || candidate.tag.startsWith("zh")) return "zh-CN";
    if (candidate.tag === "en" || candidate.tag.startsWith("en-")) return "en";
  }
  return DEFAULT_LOCALE;
}
