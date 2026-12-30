import type { APIRoute } from "astro";
import { CACHE_CONTROL } from "@/crosscutting/http/headers";
import { getHealth } from "@/modules/system/application/health";

/** GET /healthz：新 himi 自身健康检查（不依赖 himi-api 与数据库）。 */
export const GET: APIRoute = () => {
  return new Response(JSON.stringify(getHealth()), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": CACHE_CONTROL.noStore,
    },
  });
};
