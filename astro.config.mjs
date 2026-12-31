import node from "@astrojs/node";
import { defineConfig } from "astro/config";
import himi from "./build/integration/index.ts";

// 全站 SSR（ARCH-03）；主题集成驱动其余配置（旧 himi-web 设计系统兼容层，restore-theme）。
// 运行期配置（HOST/PORT/API 地址等）在 host/services.ts 中从 process.env 读取。
export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
  integrations: [himi()],
  server: { host: "127.0.0.1", port: 4321 },
  devToolbar: { enabled: false },
});
