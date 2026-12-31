# DESIGN.md — Himi 设计基础

> Semantic tokens for the current UI live in `src/styles/global.css`. Shared shell theme tokens and font declarations live in `src/styles/app/tokens.css` and `src/styles/app/font-faces.css` (the build generates subset WOFF2 files). This document describes the intended design system: when changing colors shared by light/dark themes, update both `global.css` and `styles/app/tokens.css`; tokens used only by one page (such as the about page prose colors) stay in `global.css`.

## 品牌与调性

- Himi / 氷の向こう：冷静、克制、清晰，偏内容阅读体验。
- 品牌色相：**240**（蓝紫方向）。默认跟随系统浅/深色偏好（`prefers-color-scheme`）；`ThemeToggle` 可手动切换并记忆（`data-theme` + localStorage `himi-theme`）。
- 基础文字使用系统字体栈（中文优先 PingFang SC / Microsoft YaHei，英文优先 system-ui），不请求外部字体；品牌标题沿用本地子集化的 Yozai 字体（源文件 `src/assets/fonts/Yozai-Medium.ttf`，构建生成 woff2）。

## 语义令牌

| 令牌 | 浅色 | 深色 | 用途 |
| --- | --- | --- | --- |
| `--color-canvas` | `#f8f7fb` | `#14151b` | 页面背景（`bg-canvas`） |
| `--color-surface` | `#ffffff` | `#1c1e26` | 卡片/浮层表面（`bg-surface`） |
| `--color-ink` | `#1a1b21` | `#eceaf4` | 主文字（`text-ink`） |
| `--color-muted` | `#5c5f6e` | `#a9acc0` | 次级文字（`text-muted`） |
| `--color-line` | `#dedbe8` | `#2e3140` | 分隔线/边框（`border-line`） |
| `--color-primary` | `hsl(240 64% 52%)` | `hsl(240 80% 74%)` | 主操作与强调（`bg-primary`/`text-primary`） |
| `--color-on-primary` | `#ffffff` | `#191a2e` | 主色上的文字（`text-on-primary`） |
| `--color-accent-soft` | `hsl(240 60% 95%)` | `hsl(240 30% 20%)` | 弱强调底色（`bg-accent-soft`） |
| `--color-prose-body` | `oklch(37.3% 0.034 259.733)` | `oklch(87.2% 0.01 258.338)` | 关于页 Markdown 正文（与既有 Tailwind Typography 排版观感对齐） |
| `--color-prose-heading` | `oklch(21% 0.034 264.665)` | `#ffffff` | 关于页 Markdown 标题与正文链接强调色 |
| `--radius-card` | `1rem` | `1rem` | 卡片圆角（`rounded-card`） |

> 对比度：浅色 `#1a1b21` on `#f8f7fb`、`#ffffff` on `hsl(240 64% 52%)`；深色 `#eceaf4` on `#14151b`、`#191a2e` on `hsl(240 80% 74%)` 均为高对比组合。新增颜色必须分别验证浅/深色文字对比度（≥ 4.5:1）。

深色令牌在 `prefers-color-scheme: dark` 下生效；手动主题在 `<html data-theme="light|dark">` 上覆盖（样式选择器 `:root:not([data-theme="light"])` / `:root[data-theme="dark"]`）。

## 排版

- 字体栈：`--font-sans`（body）；等宽：`--font-mono`。
- 首页标题：`text-4xl sm:text-5xl font-semibold tracking-tight`；正文 `leading-7`；次级说明 `text-sm text-muted`。
- 行宽约束：正文容器 `max-w-3xl`（骨架首页），错误页 `max-w-xl`。
- 关于页 Markdown 正文由 `src/modules/about/application/pages/AboutPage.astro` 的 `.about-prose` 渲染标题、段落、列表、链接、代码、图片、引用与分隔线，颜色使用 `--color-prose-body`/`--color-prose-heading` 语义令牌；标题带 `id` 与隐藏的 `#` 锚点（hover/focus 显示），图片带圆角。

## 间距与形状

- 页面容器：`mx-auto px-6 py-16 sm:py-24`（首页）、`px-6 py-20`（错误页）。
- 纵向间距：`gap-5`（大区块）/ `gap-4`（紧凑）。
- 按钮：`rounded-md px-4 py-2 font-medium`；链接式返回按钮带 `focus-visible` 轮廓。
- 卡片：`rounded-card`（1rem）+ `bg-surface` + `border border-line`（业务页面使用）。

## 交互与可访问性

- 所有页面顶部有跳到主要内容的 skip link（聚焦时可见）。
- 交互元素必须有 `focus-visible` 可见轮廓；不以颜色为唯一状态提示。
- 动画/过渡尊重 `prefers-reduced-motion`（全局降级已在 `global.css` 中定义）。
- 导航当前项用 `aria-current="page"`；`ThemeToggle` 的 `aria-label` 走 i18n（`zh-CN`/`en`）。
- Forms (future account and admin pages): labels are explicitly associated with controls, errors are linked through `aria-describedby`, and server errors use fixed localized copy.
- The document `lang` follows the request locale; future private/account pages and error pages output `noindex`.

## 扩展规则

1. 新颜色/圆角/字体先加令牌到 `global.css` 的 `@theme`（深色在 `prefers-color-scheme` 中覆写），并同步本表。
2. 组件只用语义工具类（`bg-canvas`、`text-ink`、`bg-primary` 等）或令牌变量，禁止在组件中写死 hex/hsl。
3. 模块组件放在对应 `modules/<name>/application/components`，类名与令牌沿用本文件；公共内容页组件位于 `home` / `articles` / `tools` / `about` 模块的 `application/{components,pages}`。
