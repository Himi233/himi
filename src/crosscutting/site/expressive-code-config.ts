import { withUserConfig } from "./config-overlay.ts";
import type { ExpressiveCodeConfig } from "./types.ts";

/**
 * Expressive Code 代码块主题（astro.config.mjs 与 setting-utils 消费）。
 * 类型见 ./types.ts。
 */
export const expressiveCodeConfig: ExpressiveCodeConfig = withUserConfig("expressiveCode", {
  // Note: Some styles (such as background color) are being overridden, see the astro.config.mjs file.
  // 代码块跟随明暗模式切换深浅主题
  theme: "github-dark",
  lightTheme: "github-light",
  darkTheme: "github-dark",
});
