import { withUserConfig } from "./config-overlay.ts";
import { resolveFontOptions as resolve } from "./font-options.ts";
import type { FontConfig, ResolvedFontOptions } from "./font-types.ts";

/**
 * 全站字体配置与解析结果。
 *
 * 默认值来自原主题的 fontConfig；内容仓可通过 `config` 领域 `font` 覆盖。
 * 模板按角色输出 `<Font>` 与 CSS 变量；构建期字体子集化通过旧兼容 shim 读取本模块。
 */
export const fontConfig: FontConfig = withUserConfig("font", {
  mode: "custom",
  fontFamilies: [
    {
      id: "outfit-body",
      family: "Outfit",
      role: "body",
      source: "fontsource",
      variants: [
        { file: "@fontsource/outfit/400.css", weight: 400, style: "normal" },
        { file: "@fontsource/outfit/500.css", weight: 500, style: "normal" },
        { file: "@fontsource/outfit/700.css", weight: 700, style: "normal" },
      ],
      fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
      display: "swap",
      preload: false,
    },
    {
      id: "yozai-cjk",
      family: "Yozai Medium",
      role: "cjk",
      source: "local",
      variants: [
        {
          file: "src/assets/fonts/Yozai-Medium.ttf",
          weight: 500,
          style: "normal",
        },
      ],
      fallback: ["system-ui", "sans-serif"],
      display: "swap",
      preload: false,
    },
    {
      id: "jetbrains-mono",
      family: "JetBrains Mono",
      role: "mono",
      source: "fontsource",
      variants: [
        {
          file: "@fontsource-variable/jetbrains-mono/index.css",
          weight: "100 800",
          style: "normal",
        },
        {
          file: "@fontsource-variable/jetbrains-mono/wght-italic.css",
          weight: "100 800",
          style: "italic",
        },
      ],
      fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      display: "swap",
      preload: false,
    },
  ],
  subsetting: {
    enable: true,
    includeContent: true,
    includeI18n: true,
    includeConfig: true,
    includeCommon: true,
    allowRemoteText: true,
  },
  budget: {
    maxTotalBytes: 6 * 1024 * 1024,
    maxFamilyBytes: 4 * 1024 * 1024,
  },
});

/** 经过校验与标准化处理后的字体配置对象，由 Astro 模板与 CSS 消费 */
export const resolvedFontOptions: ResolvedFontOptions = resolve(fontConfig);

/** 字体配置解析与校验函数 */
export const resolveFontOptions: (config: FontConfig) => ResolvedFontOptions = resolve;

export { createFontRoleStyle, getConfiguredFontRoles } from "./font-options.ts";
