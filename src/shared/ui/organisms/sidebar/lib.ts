import { siteConfig } from "@/crosscutting/site/site-config";

/**
 * 为站内路径拼上站点 base；外部 URL、hash 与协议相对地址原样返回。
 * 侧栏工具函数 `url()` 的等价子集（只处理本项目会用到的站内绝对路径）。
 */
export function withBase(path: string): string {
  if (!path || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(path)) return path;
  const base = (siteConfig.base ?? "/").replace(/\/+$/, "");
  if (!path.startsWith("/")) return `${base}/${path}`;
  return base === "" ? path : `${base}${path}`;
}

/** 侧栏 TOC 标题去掉末尾的锚点符号 "#"。 */
export function stripTrailingHash(text: string): string {
  return text.endsWith("#") ? text.slice(0, -1) : text;
}

/** 当前 shell 可用的文章/分类/系列/标签数据为空（内容层只提供文档，不提供文章集合）。 */
export const SIDEBAR_EMPTY = {
  categories: [] as { name: string; href: string; count: number }[],
  series: [] as { name: string; href: string; count: number }[],
  tags: [] as { name: string; href: string }[],
};
