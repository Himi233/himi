import type { APIRoute } from "astro";

/** 构建期生成静态 robots.txt（dist/client/robots.txt），不走 SSR。 */
export const prerender = true;

const robotsTxt = `
User-agent: *
Disallow: /_astro/

Sitemap: ${new URL("sitemap-index.xml", import.meta.env.SITE).href}
`.trim();

export const GET: APIRoute = () =>
  new Response(robotsTxt, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
