/**
 * 当前路径对应的导航高亮键。只覆盖本仓实际存在的静态页面，
 * 供顶栏脚本与导航抽屉在客户端共享；不要再引入旧主题的 nav-utils。
 */
export function resolveSitePageKey(pathname: string): string {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (normalized === "/") return "home";
  if (normalized === "/archive") return "archive";
  if (normalized === "/tools") return "projects";
  if (normalized === "/about") return "about";
  return "";
}
