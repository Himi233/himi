/**
 * 侧栏页面过滤的共享判定（本地实现）。
 * 来源：Shirone 上游 `src/shared/utils/sidebar-page.ts`，类型改用
 * `@/crosscutting/site/shell-config` 的 `ShellPageKey`，SSR（SideBar 初始渲染）
 * 与客户端（Swup 导航后同步）共用同一套判定，避免两处逻辑漂移。
 *
 * 本模块会被浏览器端脚本引用，只允许类型导入与纯函数，不得引入任何运行时配置。
 */
import type { ShellPageKey } from "@/crosscutting/site/shell-config";

export type SidebarPageKey = ShellPageKey;

/**
 * widget 是否在当前页面可见：
 * - 未配置 pages（或空数组）→ 所有页面可见；
 * - 配置了 pages → 仅当当前页面在列表中可见。
 */
export function isWidgetVisibleOnPage(
  pages: readonly ShellPageKey[] | undefined,
  currentPage: ShellPageKey | undefined,
): boolean {
  if (!pages || pages.length === 0) return true;
  return currentPage !== undefined && pages.includes(currentPage);
}

/**
 * pages 列表 → data-sidebar-pages 属性值（undefined/空数组 → ""）。
 * 客户端用 attributeToPages 还原，两端往返无损。
 */
export function pagesToAttribute(pages: readonly ShellPageKey[] | undefined): string {
  return pages?.join(",") ?? "";
}

/**
 * data-sidebar-pages 属性值 → pages 列表。
 * 空值 / 逗号分隔后的空段均归一为 undefined（= 所有页面可见）。
 */
export function attributeToPages(value: string | undefined): ShellPageKey[] | undefined {
  if (!value) return undefined;
  const pages = value.split(",").filter(Boolean) as ShellPageKey[];
  return pages.length > 0 ? pages : undefined;
}
