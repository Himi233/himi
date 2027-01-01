import type { APIRoute, GetStaticPaths } from "astro";
import { CALENDAR_DATA_NAME, createArticlesModule } from "@/modules/articles";

/** 静态产物在构建期求值；这里显式装配同一份模块实现。 */
const articles = createArticlesModule();

/** 构建期生成静态文件（dist/client/widget-data/*.json），不走 SSR。 */
export const prerender = true;

/**
 * Site-wide data a persistent sidebar widget reads in the browser, emitted
 * once instead of being serialized into every page.
 *
 * A widget's file exists only while that widget is enabled, so a disabled
 * widget leaves nothing behind in `dist/`.
 */
export const getStaticPaths: GetStaticPaths = () =>
  articles.isCalendarWidgetEnabled() ? [{ params: { name: CALENDAR_DATA_NAME } }] : [];

export const GET: APIRoute = async ({ params }) => {
  if (params.name !== CALENDAR_DATA_NAME || !articles.isCalendarWidgetEnabled()) {
    return new Response("Not Found", { status: 404 });
  }
  return new Response(JSON.stringify(await articles.getCalendarData()), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
