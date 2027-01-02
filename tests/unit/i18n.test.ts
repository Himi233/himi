import { describe, expect, it } from "vitest";
import { detectLocale, isLocale, translate, translator } from "@/crosscutting/i18n";
import { en } from "@/crosscutting/i18n/dictionaries/en";
import { zhCN } from "@/crosscutting/i18n/dictionaries/zh-CN";
import { documentLanguage } from "@/crosscutting/i18n/document-language";

describe("i18n", () => {
  it("falls back to zh-CN when no or unknown Accept-Language is provided", () => {
    expect(detectLocale(null)).toBe("zh-CN");
    expect(detectLocale("")).toBe("zh-CN");
    expect(detectLocale("ja-JP")).toBe("zh-CN");
  });

  it("respects q ordering for zh-CN and en", () => {
    expect(detectLocale("en-US,en;q=0.9,zh-CN;q=0.5")).toBe("en");
    expect(detectLocale("fr-FR,zh-TW;q=0.9,en;q=0.8")).toBe("zh-CN");
    expect(detectLocale("en;q=0, zh-CN;q=0.5")).toBe("zh-CN");
  });

  it("recognizes supported locales only", () => {
    expect(isLocale("zh-CN")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("zh")).toBe(false);
  });

  it("defaults the document language to the request locale", () => {
    expect(documentLanguage("zh-CN")).toBe("zh-CN");
    expect(documentLanguage("en")).toBe("en");
    expect(documentLanguage("en", "zh_CN")).toBe("zh-CN");
  });

  it("translates keys for both locales", () => {
    expect(translate("zh-CN", "notFound.title")).toBe("页面不存在");
    expect(translate("en", "notFound.title")).toBe("Page not found");
    expect(translator("zh-CN")("nav.tools")).toBe("工具");
    expect(translator("en")("nav.tools")).toBe("Tools");
  });

  it("serves shared compatibility keys from the same dictionaries", () => {
    expect(translate("zh-CN", "home")).toBe("首页");
    expect(translate("en", "home")).toBe("Home");
    expect(translate("zh-CN", "goToAboutPage")).toBe("前往关于页");
    expect(translate("en", "goToAboutPage")).toBe("Go to About Page");
  });

  it("keeps both dictionaries on the same key set", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(zhCN).sort());
  });
});
