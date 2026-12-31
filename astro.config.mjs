import node from "@astrojs/node";
import { defineConfig } from "astro/config";
import himi from "./build/integration/index.ts";

// Full-site SSR. The local integration supplies the remaining Astro configuration.
// Runtime configuration (HOST/PORT/API URL) is read from process.env in host/services.ts.
export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
  integrations: [himi()],
  server: { host: "127.0.0.1", port: 4321 },
  devToolbar: { enabled: false },
});
