import type { APIRoute, GetStaticPaths } from "astro";
import { getShellStylesheets } from "@/shared/ui/layouts/shell-styles";

/** 构建期生成静态文件（dist/client/shell-styles/*.css），不走 SSR。 */
export const prerender = true;

/**
 * Emits the persistent shell's stylesheets as content-hashed files. See
 * `src/shared/ui/layouts/shell-styles.ts` for why they do not go through Astro's
 * CSS pipeline; a stylesheet whose feature is off has no path here, so no file.
 */
export const getStaticPaths: GetStaticPaths = async () =>
  (await getShellStylesheets()).map((sheet) => ({
    params: { sheet: sheet.fileName },
  }));

export const GET: APIRoute = async ({ params }) => {
  const sheet = (await getShellStylesheets()).find((candidate) => candidate.fileName === params.sheet);
  if (!sheet) return new Response("Not Found", { status: 404 });
  return new Response(sheet.css, {
    headers: { "Content-Type": "text/css; charset=utf-8" },
  });
};
