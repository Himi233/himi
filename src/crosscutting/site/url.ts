/** 站内路径统一补 base；外链与锚点原样返回。 */
export function siteUrl(path: string): string {
  if (!path.startsWith("/")) return path;
  const base = import.meta.env.BASE_URL.replace(/\/+$/, "");
  return `${base}${path}`;
}
