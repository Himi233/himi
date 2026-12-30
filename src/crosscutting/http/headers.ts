/** 全局安全响应头（由 middleware 统一附加到所有响应）。 */
export const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
} as const;

export const CACHE_CONTROL = {
  /** 登录态页面、错误页与健康检查等不得被共享缓存。 */
  noStore: "private, no-store",
  /** 匿名公共 HTML 的初版策略：交给条件请求/后续缓存策略细化。 */
  publicPage: "no-cache",
} as const;
