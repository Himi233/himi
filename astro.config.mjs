// @ts-check
import node from "@astrojs/node";
import svelte from "@astrojs/svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// 全站 SSR（ARCH-03）：所有页面在请求时由 Node 渲染；不使用构建期页面预渲染。
// 运行期配置（HOST/PORT/API 地址等）在 host/services.ts 中从 process.env 读取。
export default defineConfig({
  site: "https://himi.net.cn",
  output: "server",
  adapter: node({ mode: "standalone" }),
  integrations: [svelte()],
  server: { host: "127.0.0.1", port: 4321 },
  devToolbar: { enabled: false },
  vite: {
    plugins: [tailwindcss()],
  },
});
