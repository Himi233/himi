import { defineMiddleware } from "astro:middleware";
import { buildLoginRedirect, matchRouteGuard } from "@/crosscutting/guards";
import { SECURITY_HEADERS } from "@/crosscutting/http/headers";
import { detectLocale } from "@/crosscutting/i18n";
import { getApplication } from "@/host/bootstrap";
import { createRequestContext } from "@/host/request-context";

function finalizeResponse(response: Response, requestId: string): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(name, value);
  }
  headers.set("X-Request-Id", requestId);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/**
 * 请求入口横切（ARCH-03/04/05/06）：
 * 1. 读取启动期装配的 services，并为本请求生成 requestId 与请求上下文；
 * 2. 从 Accept-Language 解析首版语言（zh-CN / en）；
 * 3. 路由守卫表匹配（骨架期为空；登录态校验与受保护路由在模块 11 接入）；
 * 4. 为所有响应附加安全响应头与 X-Request-Id。
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const requestId = crypto.randomUUID();
  const url = new URL(context.request.url);
  const services = getApplication();
  const requestContext = createRequestContext(requestId, services.logger);

  context.locals.requestId = requestId;
  context.locals.requestContext = requestContext;
  context.locals.services = services;
  context.locals.locale = detectLocale(context.request.headers.get("accept-language"));

  const guard = matchRouteGuard(url.pathname);
  if (guard !== null) {
    // TODO(模块 11)：接入 himi-api 会话校验后再放行；在此之前一律跳转登录入口，避免受保护内容未经校验即输出。
    const target = buildLoginRedirect(guard, `${url.pathname}${url.search}`);
    return finalizeResponse(new Response(null, { status: 302, headers: { Location: target } }), requestId);
  }

  const response = await next();
  return finalizeResponse(response, requestId);
});
