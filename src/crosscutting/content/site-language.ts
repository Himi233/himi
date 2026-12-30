/**
 * 站点语言的轻量读取入口。
 *
 * 只读取生成内容中的 site 配置，避免为读取 lang 而把文档/数据等全部生成内容
 * 带入客户端模块图。过渡期旧主题 i18n 使用此入口。
 */
import siteJson from "@/generated/content/config/site.json";

/** 取 site.yaml 的 lang（例如 zh_CN / en）；缺失或非字符串时回退 en。 */
export function getSiteLanguage(): string {
  const lang: unknown = siteJson.lang;
  return typeof lang === "string" && lang.length > 0 ? lang : "en";
}
