export type GuardRequirement = "session" | "admin";

export interface RouteGuardRule {
  /** 受保护路径前缀：精确匹配前缀本身，或 `<prefix>/...`。 */
  readonly prefix: string;
  readonly require: GuardRequirement;
  /** 未满足条件时跳转的登录入口（如 /login 或 /admin/login）。 */
  readonly loginPath: string;
}

/**
 * 路由守卫表（骨架期为空；业务模块 11/12 接入 /me、/admin 等受保护页面时登记）。
 * 守卫只是体验优化与流量截流层，权威鉴权始终在 himi-api（RBAC-03）。
 */
export const ROUTE_GUARDS: readonly RouteGuardRule[] = [];

function normalizePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed.startsWith("/")) throw new Error(`Route path must start with "/": ${path}`);
  return trimmed.length > 1 ? trimmed.replace(/\/+$/, "") : "/";
}

/** 返回命中的最具体（前缀最长）守卫规则；没有命中返回 null。 */
export function matchRouteGuard(
  pathname: string,
  rules: readonly RouteGuardRule[] = ROUTE_GUARDS,
): RouteGuardRule | null {
  const path = normalizePath(pathname);
  let matched: { rule: RouteGuardRule; length: number } | null = null;

  for (const rule of rules) {
    const prefix = normalizePath(rule.prefix);
    const hit = prefix === "/" || path === prefix || path.startsWith(`${prefix}/`);
    if (!hit) continue;
    if (matched === null || prefix.length > matched.length) {
      matched = { rule, length: prefix.length };
    }
  }

  return matched?.rule ?? null;
}

/** 构造带 next 的登录跳转地址；next 始终使用编码后的站内路径（不以 // 开头）。 */
export function buildLoginRedirect(rule: RouteGuardRule, pathname: string): string {
  const next = pathname.startsWith("/") && !pathname.startsWith("//") ? pathname : "/";
  return `${rule.loginPath}?next=${encodeURIComponent(next)}`;
}
