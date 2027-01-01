# DESIGN.md — Himi 设计基础

> Semantic colors live in `src/styles/app/tokens.css` (the M3 semantic layer: light `:root`, dark `:root.dark`, with dynamic `--mc-*` scheme variables). `src/styles/global.css` maps the legacy `--color-*` aliases and Tailwind utilities onto those tokens and keeps prose rendering; `src/styles/app/font-faces.css` declares the generated font faces (the build generates subset WOFF2 files). When changing colors, update `tokens.css`, keep the alias mapping in `global.css`, and sync this document. All pages, including error pages, use one runtime theme state: `<html class="dark">`. The `data-theme` attribute on `<html>` is reserved for Expressive Code's `github-light` / `github-dark` syntax theme.

## 品牌与调性

- Himi / 氷の向こう：冷静、克制、清晰，偏内容阅读体验。
- 品牌色相：**240**（蓝紫方向，由 `--hue` 与动态配色驱动）。明暗偏好存于 localStorage `theme`（`light|dark|auto`，默认 `auto`）；`LightDarkSwitch` 与 `src/crosscutting/theme/setting-utils.ts` 负责系统偏好同步、手动切换，并写入或移除 `<html class="dark">`。`data-theme` 只标识代码高亮主题，不参与页面明暗 token 选择。
- 基础文字使用系统字体栈（中文优先 PingFang SC / Microsoft YaHei，英文优先 system-ui），不请求外部字体；品牌标题沿用本地子集化的 Yozai 字体（源文件 `src/assets/fonts/Yozai-Medium.ttf`，构建生成 woff2）。

## 语义令牌

| 语义别名 | 映射目标（`tokens.css`） | 用途 |
| --- | --- | --- |
| `--color-canvas` | `--page-bg` | 页面背景（`bg-canvas`） |
| `--color-surface` | `--surface-container-lowest` | 卡片/浮层表面（`bg-surface`） |
| `--color-ink` | `--on-surface` | 主文字（`text-ink`） |
| `--color-muted` | `--on-surface-variant` | 次级文字（`text-muted`） |
| `--color-line` | `--outline-variant` | 分隔线/边框（`border-line`） |
| `--color-primary` | `--primary` | 主操作与强调（`bg-primary`/`text-primary`） |
| `--color-on-primary` | `--on-primary` | 主色上的文字（`text-on-primary`） |
| `--color-accent-soft` | `--primary-container` | 弱强调底色（`bg-accent-soft`） |
| `--color-prose-body` | `--on-surface-variant` | Markdown 正文（`--color-prose-body`） |
| `--color-prose-heading` | `--on-surface` | Markdown 标题与正文链接强调色 |
| `--radius-card` | `1rem` | 卡片圆角（`rounded-card`） |

> 对比度：具体浅/深色值来自 `tokens.css` 的 M3 动态配色与回退值；新增或修改颜色必须分别在浅色和深色下验证文字对比度（≥ 4.5:1）。

浅深切换只由 `<html class="dark">` 驱动：`tokens.css` 在 `:root` / `:root.dark` 中定义 M3 令牌，`global.css` 的别名随这些令牌同步；组件不要用 `prefers-color-scheme` 或 `[data-theme]` 直接选色。`data-theme` 仅用于 Expressive Code 代码高亮。

## 排版

- 字体栈：`--font-sans`（body）；等宽：`--font-mono`。
- 首页标题：`text-4xl sm:text-5xl font-semibold tracking-tight`；正文 `leading-7`；次级说明 `text-sm text-muted`。
- 行宽约束：正文容器 `max-w-3xl`（骨架首页），错误页 `max-w-xl`。
- 关于页 Markdown 正文由 `src/modules/about/pages/about.astro` 的 `.about-prose` 渲染标题、段落、列表、链接、代码、图片、引用与分隔线，颜色使用 `--color-prose-body`/`--color-prose-heading` 语义令牌；标题带 `id` 与隐藏的 `#` 锚点（hover/focus 显示），图片带圆角。

## 间距与形状

- 页面容器：`mx-auto px-6 py-16 sm:py-24`（首页）、`px-6 py-20`（错误页）。
- 纵向间距：`gap-5`（大区块）/ `gap-4`（紧凑）。
- 按钮：`rounded-md px-4 py-2 font-medium`；链接式返回按钮带 `focus-visible` 轮廓。
- 卡片：`rounded-card`（1rem）+ `bg-surface` + `border border-line`（业务页面使用）。

## 交互与可访问性

- 所有页面顶部有跳到主要内容的 skip link（聚焦时可见）。
- 交互元素必须有 `focus-visible` 可见轮廓；不以颜色为唯一状态提示。
- 动画/过渡尊重 `prefers-reduced-motion`（全局降级已在 `global.css` 中定义）。
- 导航当前项用 `aria-current="page"`；`LightDarkSwitch` 的 `aria-label` 走 i18n（`zh-CN`/`en`）。
- Forms (future account and admin pages): labels are explicitly associated with controls, errors are linked through `aria-describedby`, and server errors use fixed localized copy.
- The document `lang` follows the request locale; future private/account pages and error pages output `noindex`.

## 扩展规则

1. 新颜色先加语义令牌到 `src/styles/app/tokens.css`（浅色 `:root`、深色 `:root.dark`）；`global.css` 的兼容别名只映射既有令牌，并同步本表。
2. 组件只用语义工具类（`bg-canvas`、`text-ink`、`bg-primary` 等）或令牌变量，禁止在组件中写死 hex/hsl。
3. 模块组件放在对应 `modules/<name>/application/components`，页面组合放在 `modules/<name>/pages`，类名与令牌沿用本文件。
