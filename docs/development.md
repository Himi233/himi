# 开发指南

## 环境准备（Windows）

```powershell
$env:Path = 'D:\Tools\NVM\nodejs;' + $env:Path
node --version      # v26.13.0
pnpm.cmd --version  # 11.28.2
Set-Location D:\Projects\Develop\himi
pnpm.cmd install
```

- 默认 PATH 中的 `node` 可能是 v22；不切换会导致 `engines` / Astro 7 运行问题。
- GitHub 推送/API 访问使用代理 `http://127.0.0.1:7900`（`git -c http.proxy=http://127.0.0.1:7900 push ...`）；本机直连 GitHub 不稳定。

## 脚本

| 命令 | 作用 |
| --- | --- |
| `pnpm.cmd dev` | Astro 开发服务器（默认 `http://127.0.0.1:4321`，先同步内容） |
| `pnpm.cmd check` | `astro check` + `biome check .`（先同步内容） |
| `pnpm.cmd test` | Vitest 单测（`tests/**/*.test.ts`，不启动网络；先同步内容） |
| `pnpm.cmd build` | 全站 SSR 构建：`dist/client` + `dist/server`（先同步内容） |
| `pnpm.cmd start` | 以 `.env`（若存在）启动 `dist/server/entry.mjs`（先同步内容） |
| `pnpm.cmd content:sync` / `content:validate` / `content:check` | 手动同步 / 只校验 / 比对物化产物与内容源（后两者不写盘） |
| `pnpm.cmd theme:sync` | 过渡期：旧主题数据/文本/图片物化与站点覆盖合并 |
| `pnpm.cmd images:build` | H2 静态图片：sharp 将 `src/assets/images/**` 预生成为多宽度 WebP/AVIF（`public/media/images/**`）并写 `src/generated/images/manifest.ts` |
| `pnpm.cmd lint` / `format` | Biome 检查 / 格式化 |

> `dev`/`check`/`test`/`build` 前依次自动执行 `content:sync`、`theme:sync` 与 `images:build`；`start` 只启动已构建产物；手工执行对应命令时按需单独运行。
>
> 仓库根 `.gitattributes` 约定 `* text=auto eol=lf`。Windows 下若工作区被转成 CRLF，`pnpm.cmd check` 的 Biome 会报整文件格式错误；先执行 `pnpm.cmd format` 再检查，提交前用 `git diff --ignore-space-at-eol` 区分真实改动与纯行尾噪声。

## 本地跑起生产构建

```powershell
$env:Path = 'D:\Tools\NVM\nodejs;' + $env:Path
pnpm.cmd build
$env:HOST = '127.0.0.1'
$env:PORT = '4321'
node .\dist\server\entry.mjs
# 另开终端：
curl.exe -s -o NUL -w 'home=%{http_code}\\n' http://127.0.0.1:4321/
curl.exe -s http://127.0.0.1:4321/healthz
curl.exe -s -o NUL -w '404=%{http_code}\\n' http://127.0.0.1:4321/no-such-page
```

> `curl.exe` 在 PowerShell 5.1 下用 `curl.exe`，避免 `curl` 别名指向 `Invoke-WebRequest`。

## 环境变量

见 `.env.example` 与 `docs/architecture.md` §5；`.env` 不入库。测试不依赖真实 `.env` 与网络（HTTP 客户端测试注入 `fetchImpl` / mock handler）。

## 内容同步（第 3 部分）

- 内容源：`himi-content`（默认 `../himi-content`，可用 `CONTENT_DIR` 覆盖）。`dev`、`build`、`check`、`test`、`start` 前自动执行 `content:sync`；也可手动执行 `pnpm.cmd content:sync`。
- 只校验不写盘：`pnpm.cmd content:validate`；检查物化产物是否与内容源一致（不写盘）：`pnpm.cmd content:check`。
- 物化产物（不手改）：`src/generated/content/{config,data/*.json,documents.json,manifest.json}`；静态资源：`assets/**` → `public/assets/**`，`content/` 非 Markdown 文件 → `public/content/**`，`public/**` 原样 → `public/**`。
- 配置只接受 `config/{site,profile,projects,skills,music}.yaml` 与 `config/footer.html`；未知键、未知配置文件、类型错误、分类缺失或名重复会让同步失败。
- 数据 `data/*.ts` 由 Node 26 类型剥离加载并转 JSON；文档 `content/**/*.md` → `documents.json`（`content/spec/about.md` 必需）。
- CI 用夹具 `tests/fixtures/content`（`CONTENT_DIR=tests/fixtures/content`）；真实内容由 `himi-content` 调用本仓可复用 `.github/workflows/content-validate.yml` 校验；发布构建需使用真实 `himi-content`。
- 映射、校验规则、manifest 与 favicon 缺口说明见 `docs/architecture.md` §5.1。

## 静态图片与静态端点（H2）

- `pnpm.cmd images:build`（`scripts/images/build-static-images.mjs`）用 sharp 在构建期生成 7 个源图的 24 份 WebP/AVIF 到 `public/media/images/**`（gitignored，URL `/media/images/...`，文件名带内容哈希），并写出 `src/generated/images/manifest.ts`（gitignored，不手改）。档位与动图/大图策略见脚本 `sourceProfiles`；`og-cover` 跳过。
- 页面统一经 `src/shared/ui/media/static-images.ts` 的 `getStaticImageSet(src, widths)` 读取候选（Banner / Profile / MusicSidebar / PostCard；旧 `src/shared/utils/static-images.ts` 仅兼容 shim）；未命中回退原图或 `resolveImageAsset`。不再调用 Astro `getImage`，也没有 `/_image` 链接；新增图片源或档位要同步脚本、页面 widths 与 `tests/unit/static-images.test.ts`，并更新 `docs/architecture.md` §5.2。
- `shell-styles/[sheet].css.ts`、`widget-data/[name].json.ts`、`robots.txt.ts` 均 `prerender = true`：构建后位于 `dist/client/shell-styles/`、`dist/client/widget-data/`、`dist/client/robots.txt`。页面路由仍全部 SSR；不要把这些 `prerender` 推广到页面。
- 本地验证：`pnpm.cmd build` 后 `node dist/server/entry.mjs`，首页 HTML 中 `/_image` 计数应为 0、`/media/images/` 引用存在；`/robots.txt`、`/shell-styles/<hash>.css`、`/widget-data/calendar.json` 返回 200。Nginx 模板同步见 `../himi-deploy/deploy/frontend/nginx/conf.d/himi.conf.example`。

## 主题同步与公共内容页（restore-theme 过渡态；S2 重写进行中）

- **旧主题恢复**：`restore-theme` 分支从 `himi-web`（MIT，上游 Shirone）恢复了旧主题源码并接管公共页面渲染（旧主题音乐栏、Swup、主题切换随之恢复）。S2 已完成：PR-B 样式/令牌归位 `src/styles/theme/`（Biome 排除旧主题目录）；PR-C `src/utils`→`src/shared/utils`、`src/types`→`src/shared/types`、`src/constants`→`src/shared/constants`、`src/config`→`src/crosscutting/config/legacy`（别名 `@utils/`、`@constants/` 改指新路径，新增 `@config/`）；PR-D 页面组合迁入 `src/modules/<name>/application/pages/*.astro`，`src/pages/{index,archive,tools,about}.astro` 改为薄壳；PR-E1 i18n 统一到 `src/crosscutting/i18n/`（旧主题兼容 `i18n()` 与新层 `translate()` 共用 `dictionaries/{zh-CN,en}.ts`，`@i18n/*` 指向新目录，`i18n/legacy/` 已删除）；PR-E2 站点与主题运行时统一到 `src/crosscutting/site/` 与 `src/crosscutting/theme/`，删除 `src/shared/constants/`、`src/user/` 与 `@constants/` 别名，旧路径只留兼容 shim（含 `shared/utils/static-images.ts`）；PR-F1 重写共享壳层：`src/shared/ui/organisms/{TopAppBar.astro,Footer.astro,SiteNavigationDrawer.svelte}`、`src/shared/ui/atoms/FooterBar.astro` 与 `crosscutting/site/{navigation,route-key,url}.ts` 接管顶栏/页脚/移动抽屉，删除旧壳层组件；PR-F2a 以 `src/shared/ui/layouts/AppLayout.astro` 取代旧 `src/layouts/{Layout,MainGridLayout}.astro`，将侧栏、音乐栏、搜索、显示设置、右键菜单、横幅、分类栏、浮动控件及客户端脚本迁入 `src/shared/ui/{organisms,scripts,media}`，4 个模块页面改用 `AppLayout`；PR-G2 已将关于页重写为新分层：`modules/about/application/pages/AboutPage.astro` + `application/components/SkillSection.svelte`，`domain/model.ts` 定义 `AboutContent`、`domain/ports.ts` 定义 `AboutGateway`，由 `infrastructure/about-gateway.ts` 读取 `crosscutting/content`，删除旧主题 Markdown/SkillCard/SkillSection 与旧 about 配置；壳层与新分层关于页按 `Astro.locals.locale` 输出 zh-CN/en。剩余旧主题路径（`src/components` 内容组件、`src/shared/{types,utils}` 未迁文件、`src/crosscutting/config/legacy` 等）均在 `tests/unit/architecture.test.ts` 的 `LEGACY_DIRECTORIES` 只减不增清单内，逐页重写完成后删除；当前剩余 3 个过渡模块页面（home/articles/tools）在 `LEGACY_MODULE_PAGE_ALLOWLIST` 中（只减不增），`pages/tools.astro` 与两个静态端点暂留 `LEGACY_PAGE_ALLOWLIST`（`tools.astro` 仅配置开关 import）。
- **theme:sync**：`scripts/theme/sync.mjs` 物化 `src/content/`、`src/data/`、`src/crosscutting/site/generated-user-config.ts`、`src/assets/images/`、`src/crosscutting/config/legacy/FooterConfig.html`（不手改）；`src/assets/fonts/`（如 Yozai-Medium.ttf）入仓。站点/配置覆盖经 `src/crosscutting/site/generated-user-config.ts` 合并旧主题 `src/crosscutting/config/legacy/*` 默认值与 himi-content 白名单配置。
- **路由**：`/`（首页）、`/archive/`（文章空态）、`/tools/`（工具页唯一主入口）、`/about/`（关于 + `#skills` 锚点）、`/healthz`；`/projects/` 与 `/skills/` 不设路由（404，无重定向；用户 2026-12-31 选方案 1）。`src/pages/{index,archive,tools,about}.astro` 为薄壳，分别渲染 `modules/<name>/application/pages/{HomePage,ArticlesPage,ToolsPage,AboutPage}.astro`；PR-G2 后 `/about/` 的 `AboutPage.astro` 已由新分层实现，其余 3 个模块页面内容区仍由旧主题组件渲染（工具页为旧主题 `ProjectSection`），重写完成一页即从 `LEGACY_MODULE_PAGE_ALLOWLIST` 移除；PR-F1/F2a 起布局与全部内容壳层（AppLayout、顶栏/页脚/移动抽屉、侧栏、音乐栏、搜索、显示设置、右键菜单、横幅、分类栏、浮动控件）由 `src/shared/ui/` 共享实现渲染，导航统一 `crosscutting/site/navigation.ts`。`src/pages/projects.astro`、`skills.astro` 已删除；旧 `src/layouts/` 已删除。
- **数据来源**：旧主题页面经 `src/shared/utils/feature-data` 等旧主题工具读取 `theme:sync` 生成的 `src/data`/`src/content`；新分层关于页经 `about` 的 `AboutGateway` 端口（adapter 读取 `crosscutting/content`）读取内容（Markdown 使用统一锚点 id 的 heading 渲染器）。`himi-content` 仍是唯一内容源（`content:sync`）。文章在 `himi-api` 接口未建前只呈空态（PRD DATA-06/DATA-07；文章真实数据在模块 7 接入）。
- **i18n 状态（PR-E1/F1/F2a）**：i18n 已统一到 `src/crosscutting/i18n/`——旧主题运行时 `i18n(key)`（`translation.ts` + `active-locale.ts`）与新分层 `translate(locale, key)` / `translator(locale)`（`index.ts`）共用 `dictionaries/zh-CN.ts` 与 `en.ts`；`i18nKey.ts`、`i18nKey-runtime.mjs`、`locales.ts`、`locale-aliases.ts` 也在该目录，`@i18n/*` 指向这里，`src/i18n/` 与 `i18n/legacy/` 均已删除。PR-F1/F2a 起共享壳层（AppLayout、顶栏/页脚/移动抽屉、侧栏、音乐栏等）与新分层关于页按 `Astro.locals.locale` 输出 `zh-CN`/`en`；其余旧主题内容区仍取生成后的站点配置（当前 `zh_CN`），全站运行时 `en` 切换待逐页重写完成；新分层代码/测试使用 `translate()`。`tests/unit/architecture.test.ts` 锁定不再存在 `src/i18n` 或 `crosscutting/i18n/legacy`，`tests/unit/i18n.test.ts` 校验两份字典 key 集合一致。
- **站点/主题运行时（PR-E2）**：`src/crosscutting/site/`（`types.ts`、`constants.ts`、`icon.ts`、`config-overlay.ts`、`site-config.ts`、`expressive-code-config.ts` 与生成的 `generated-user-config.ts`）和 `src/crosscutting/theme/`（`mc-types.ts`、`mc-utils.ts`、`preferences-storage.ts`、`theme-utils.ts`、`setting-utils.ts`、`default-scheme-style.ts`）为全站唯一运行时；旧主题组件直接引用它们。`src/user/` 与 `src/shared/constants/` 已删除；兼容 shim 仅 `src/shared/types/{config,textureConfig}.ts`、`src/shared/utils/config-overlay.ts`、`src/crosscutting/config/legacy/{siteConfig,expressiveCodeConfig}.ts`，必须使用带 `.ts` 的相对导入（这些文件会被 Node 直接加载，`@/` 别名只在 Astro/Vite 中解析）。
- **测试夹具**：`tests/fixtures/content/` 含 `content/spec/about-illustration.webp`，因此内容管线夹具的 `publicFiles` 期望为 1 个文件（`content/spec/about-illustration.webp`）。
- 新增/调整公开页面时同步更新 `docs/legacy-routes.md`、`README.md` 路由表与本文件；新分层文案必须同时补 `zh-CN`/`en` 字典。

## 分层与目录

见 `docs/architecture.md` §2–§3 与 `src/modules/README.md`。要点：

- `src/pages` 只做薄壳（路由解析与守卫开关）；页面组合放 `modules/<name>/application/pages/`，交互岛放 `application/components/`；PR-G2 后关于页已脱离旧主题，剩余 3 个过渡模块页面（home/articles/tools）仍受 `LEGACY_MODULE_PAGE_ALLOWLIST` 约束渲染旧主题，重写后删除白名单条目；
- 顶层目录基线（PR-G1）：目标是 `assets/`（仅 `assets/fonts/` 入仓长期保留，`assets/images/` 为过渡生成物）、`crosscutting/`、`generated/`（内容同步/图片清单生成区，不手改）、`host/`、`modules/`、`pages/`、`shared/`、`styles/`（`global.css` 与令牌为新层入口，`styles/theme/` 随旧主题删除）；顶层过渡存量仅 `components/`、`content/`、`data/`，旧根文件 `content.config.ts`、`env-legacy.d.ts`、`global.d.ts` 只减不增。`tests/unit/architecture.test.ts` 的 `TARGET_SRC_DIRECTORIES`/`TARGET_SRC_ROOT_FILES` 与 `LEGACY_*` 清单锁定当前并集，新增顶层目录或文件须先改架构文档与目标清单；
- 只有基础设施层发外部 HTTP；浏览器只与本站同源交互；
- 依赖倒置（PR-G1）：仅当模块需要外部能力或可替换数据边界时，在 `domain/ports.ts` 定义端口；`application` 的工厂通过构造参数接收端口并返回用例服务，`infrastructure` 实现端口并做 DTO↔领域模型映射（调用外部 HTTP 时用共享 `HttpClient`/ky；如 `about` 的本地内容 adapter 读取 `crosscutting/content`）；模块有 `infrastructure/` 时必须提供 `domain/ports.ts` 与公开装配入口 `index.ts`，由 `host` 组合根（`host/runtime.ts` 的 `RuntimeDependencies`）调用工厂并注入实现；`/healthz` 等纯规则模块不强制造空端口。业务层不得直接 `import "ky"`、依赖 infrastructure 或调用 `fetch`。服务端请求级 DI 使用组合根与显式参数，不使用 Svelte `setContext`/`getContext`；请求数据不进进程级单例；
- 跨模块经 `shared/contracts` 或模块 `index.ts`；
- 不手改 `dist/`、`.astro/`。

## i18n

- 新分层：文案 key 在 `src/crosscutting/i18n/index.ts` 中由 `zh-CN` 字典推导类型；`en` 必须覆盖同一组 key（`satisfies` 在类型检查时约束）；新增 key 同时改 `src/crosscutting/i18n/dictionaries/zh-CN.ts` 与 `en.ts`，使用 `translate(locale, key)` / `translator(locale)`；语言由 middleware 从 `Accept-Language` 解析并放入 `Astro.locals.locale`。
- 统一运行时（PR-E1/F1）：旧主题兼容 API `i18n(key)` 从 `src/crosscutting/i18n/active-locale.ts` 取当前配置语言（由生成的 site 配置决定，当前 `zh_CN`）；新分层 `translate(locale, key)` 显式传入 locale（middleware 从 `Accept-Language` 解析并放入 `Astro.locals.locale`）。两者共用同一套 `dictionaries/zh-CN.ts`/`en.ts`（key 为普通字符串字面量，`zh-CN` 推导 `TranslationKey`，`en` 以 `satisfies` 约束同键集）；PR-F1 起共享壳层接受 `Accept-Language: en` 并输出英文导航/页脚/抽屉文案，旧主题内容区仍按 `zh_CN` 渲染（待逐页重写），`src/i18n` 已不存在、`src/crosscutting/i18n/legacy/` 已删除。

## 测试

- `tests/unit/`：vitest，覆盖 config、i18n、guards、HTTP 客户端（ky：成功/ProblemDetails/GET 重试与 POST 不重试/网络/超时/204/非法 JSON/mock）、架构边界静态检查（`architecture.test.ts`，含 ky 仅允许在 `shared/infrastructure/http/`、PR-F1/F2a 新壳层/旧布局与壳层删除断言、PR-G1 顶层目录清单/端口与工厂要求/application 与 domain 依赖方向断言、PR-G2 about 端口/adapter/旧组件删除断言、旧主题白名单只减不增）与内容同步（`content-pipeline.test.ts`、`content-loader.test.ts`、`content-assets.test.ts`）。
- 公共内容页与 Markdown 测试：`pages.test.ts`（首页 Banner/简介/最新文章区、文章空态、工具映射、关于技能分组与标题锚点）、`about.test.ts`（PR-G2 注入 fake `AboutGateway`、按 locale 投影 ViewModel、空技能组过滤、未知技能等级回退、`host` 装配真实模块）、`content-markdown.test.ts`（图片改写/alt/loading、外链 `noopener noreferrer`、站内链接、原始 HTML 转义、标题 slug id 与 anchor、重复标题后缀、`linkify=false`）、`static-images.test.ts`（H2：key 归一化 / 档位过滤 / 无 `/_image` 候选）、`navigation.test.ts`（PR-F1 四路由归一化、zh-CN/en 导航名与 URL）、`shell-scripts.test.ts`（F2a 壳层脚本行为与 SSR guard）；当前共 15 文件 81 项测试（含内容管线夹具 `about-illustration.webp`、工具页文案/路由变更适配、旧主题过渡棘轮、i18n 统一（旧键 `home`/`goToAboutPage` 可经新层 `translate()` 翻译 + 两份字典 key 集合一致）、PR-D 页面薄壳/模块页面白名单、PR-E2 运行时位置与旧路径 shim、PR-F1 新壳层与旧壳层删除断言、PR-F2a AppLayout/旧布局删除断言、PR-G1 目录/依赖倒置断言、PR-G2 关于页新分层与旧组件删除断言）。
- 运行：`pnpm.cmd test`。HTTP 测试一律注入 `fetchImpl`（经 ky 的 `fetch` 选项），禁止访问真实网络。
- 字体：`pnpm.cmd fonts:check` 在 build 末尾自动执行，扫描 `dist` 下 `.html/.css/.mjs/.js` 中的 `url(...)` 字体引用并在 `dist/client` 解析（纯 SSR 的 `@font-face` 内联在 server chunk），校验无远程/未压缩字体与预算；PR-F2a 构建 4 个 woff2 共 288.3 KB（预算 6144 KB；字体子集随页面输出文本变化）。
- Playwright 未加入项目依赖；本地外观验收使用缓存中的 playwright-core + Edge headless（截图见 artifacts `20261231-Himi样式还原/screenshots`）。
- PR-D 页面薄壳验证：`pnpm.cmd check`（Astro 0 errors；Biome 1 info `src/shared/utils/emoji-input.ts:295`）、`pnpm.cmd test`（12 文件 61 项通过）、`pnpm.cmd build`（成功，字体 317.7 KB / 6144 KB 预算）；本地 SSR 冒烟 `/`、`/archive/`、`/tools/`、`/about/`、`/healthz/`、`/robots.txt`、`/widget-data/calendar.json` 200；`/projects/`、`/skills/`、`/nope/` 404；四页壳标记（音乐栏 31 个元素、Swup 容器、导航 首页/文章/工具/关于）齐全。截图与基线差异归因：S0 前基线导航文案（现为 首页/文章/工具/关于）与工具页标题/计数（工具、2 个工具）的有意改名；其余 y474–566 banner 区为横幅动画时序噪声。
- PR-E1 i18n 统一验证（2026-12-31）：`pnpm.cmd check`（Astro 348 文件 0 errors 0 warnings 1 hint；Biome 1 info）、`pnpm.cmd test`（12 文件 63 项通过）、`pnpm.cmd build`（成功；字体 305.4 KB / 6144 KB 预算）。
- PR-E2 站点/主题运行时验证（2026-12-31）：`pnpm.cmd check`（Astro 352 文件 0 errors 0 warnings 1 hint；Biome 85 文件 1 info `biome.json:33` recommended 已弃用）、`pnpm.cmd test`（12 文件 64 项通过）、`pnpm.cmd build`（成功；字体 292.3 KB / 6144 KB 预算）；本地 SSR 冒烟 `/`、`/archive/`、`/tools/`、`/about/`、`/healthz` 200，`/projects/`、`/skills/`、`/nope/` 404，首页含 favicon 资产引用与 `--mc-primary` 主题变量、`lang="zh-CN"`。Node 直接加载（字体检查/主题同步等）不经 `@/` 别名，旧路径 shim 改相对 `.ts` 导入后构建通过。
- PR-F1 共享壳层验证（2026-12-31）：`pnpm.cmd check`（Astro 356 文件 0 errors 0 warnings 1 hint；Biome 90 文件 1 info）、`pnpm.cmd test`（13 文件 68 项通过）、`pnpm.cmd build`（成功；字体 292.3 KB / 6144 KB 预算）；本地 SSR 冒烟 `/`、`/archive/`、`/tools/`、`/about/`、`/healthz` 200，`/projects/`、`/skills/` 404，zh-CN 与 `Accept-Language: en` 的顶栏/页脚文案正确。浏览器（Edge headless）验证桌面四页、工具入口、显示设置、桌面隐藏/移动显示抽屉按钮、移动抽屉打开/关闭与焦点回收、Swup 点击导航后 URL 与 active 同步，无 console/page error；截图与 PR-D 基线差异仅在首页页脚中文化文案（y686–721）及横幅动画时序噪声，无结构性回归。`src/shared/ui/` 新壳层不引用旧主题组件；`tests/unit/architecture.test.ts` 同步锁定旧壳层已删除。
- PR-F2a 应用布局/内容壳层验证（2026-12-31）：`pnpm.cmd check`（Astro 388 文件 0 errors 0 warnings 2 hints；Biome 129 文件 23 warnings 1 info）、`pnpm.cmd test`（14 文件 73 项通过）、`pnpm.cmd build`（成功；字体 288.3 KB / 6144 KB 预算）；本地 SSR 冒烟四页 200、`/healthz` 200、`/projects/`、`/skills/` 404，无 console/page error；桌面壳层几何与 PR-F1 基线逐项一致（顶栏/横幅/主区/侧栏/Swup 容器坐标与尺寸相同），显示设置、Spinner/轻提示、右键菜单、音乐栏 31 元素、Swup 导航与移动抽屉均通过。截图对基线有少量像素差，来自字体子集文件名/字形抗锯齿（虚拟字体 CSS 变量 hash 不同、woff2 244,112→240,044 bytes）；头像改用 `getStaticImageSet` 后头像区域与基线一致；未发现结构性视觉差异。`src/shared/ui/` 全量不引用旧主题组件，`src/layouts/{Layout,MainGridLayout}.astro` 与旧壳层组件已删除，`tests/unit/architecture.test.ts` 同步锁定 `AppLayout` 与旧布局删除。
- PR-G1 目录与依赖倒置规则验证（2026-12-31）：`pnpm.cmd check` 退出码 0（Astro check 通过；Biome 130 文件 24 warnings 1 info，均为既有提示）；`pnpm.cmd test` 退出码 0（14 文件 78 项通过，其中 `architecture.test.ts` 23 项）；`pnpm.cmd build` 退出码 0（成功；字体子集 4 个 woff2 共 288.3 KB / 6144 KB 预算）。PR-G1 固化规则与文档并新增 `src/host/runtime.ts`，未改可见页面；当前各模块均没有 `infrastructure/` 目录：`home/articles/tools/about` 为纯静态内容模块，`system` 的 `/healthz` 为纯函数，不创建空端口；后续接入 himi-api 的业务模块按 `domain/ports.ts` + `infrastructure/` + `index.ts` 工厂落地。
- PR-G2 关于页新分层验证（2026-12-31）：`modules/about` 新增 `domain/model.ts`（`AboutContent` 等）、`domain/ports.ts`（`AboutGateway`）、`infrastructure/about-gateway.ts`（读取 `crosscutting/content`）、`index.ts` 工厂与 `application/components/SkillSection.svelte` / `application/pages/AboutPage.astro`；`host/runtime.ts` 注入真实内容适配器，`host/services.ts` 经 `createAboutService` 装配；旧 `components/content/Markdown.astro`、`molecules/SkillCard.svelte`、`organisms/SkillSection.svelte`、`application/components/SkillSection.astro`、旧 `aboutConfig` 删除。`pnpm.cmd check` 退出码 0（Astro check 通过；Biome 136 文件 25 warnings 1 info，既有提示）；`pnpm.cmd test` 退出码 0（15 文件 81 项通过）；`pnpm.cmd build` 退出码 0（成功；字体 4 个 woff2 共 288.3 KB / 6144 KB）；本地 SSR + 浏览器验证：`/about/` 200、5 个标题 id/anchor（`himi`、`技术栈`、`工具`、`now`、`联系`）、正文段落与 h2 计算色与旧主题基线一致、锚点默认 opacity 0 hover 显示、无 `ASP.NET` 自动链接、壳层与技能清单正常，其余四页 200、`/projects/`、`/skills/`、`/nope/` 404，无 console/page error。`AppLayout.astro` 补 `import "@/styles/global.css"`，使新分层页面（含 about）加载语义令牌；旧主题页面凭其旧样式入口仍正常。

## 新增模块（速查）

1. 先改 `../Himi接口契约.md`；
2. 新建 `src/modules/<name>/{domain,application,index.ts}`；只有需要外部能力或可替换数据边界时才加 `domain/ports.ts` 与 `infrastructure/`（存在 `infrastructure/` 时这两者必需），无外部能力的模块不造空端口；
3. 在 `src/host/services.ts` 把 `RuntimeDependencies` 传给模块 `index.ts` 工厂，把模块服务加入 `Services`；请求级数据（Cookie、locale、requestId）由 middleware/页面显式传参，不放进程单例；
4. `src/pages/<route>.astro` 薄壳只读 `Astro.locals.services` 与调用模块 application，不自行创建 adapter；
5. 需要守卫的路由登记 `src/crosscutting/guards/guards.ts` 的 `ROUTE_GUARDS`；
6. 两个语言字典同步 key；
7. 补测试 + `pnpm.cmd check && pnpm.cmd test && pnpm.cmd build`；
8. 同步文档。

## CI

`.github/workflows/ci.yml` 在 `push main`、`pull_request → main`、`workflow_dispatch` 运行：`pnpm install --frozen-lockfile` → `pnpm check` → `pnpm test` → `pnpm build`（Node 26.13.0，ubuntu-24.04），`CONTENT_DIR=tests/fixtures/content`（公共仓不拉私有内容仓）。**只校验，不部署**。`.github/workflows/content-validate.yml` 是供 `himi-content` 的 `workflow_call` 可复用校验流程（只运行 `pnpm content:validate`）。

## 常见问题

- **`astro: command not found` / 版本不符**：确认已执行 `pnpm.cmd install` 且 PATH 中 node 为 26.13.0。
- **`loadConfig` 报 `CONFIG_INVALID`**：检查 `PORT` 为 1–65535 整数、`HIMI_API_BASE_URL` 为 http(s) URL、`NODE_ENV=production` 时 `HOST=127.0.0.1`、`HIMI_API_MOCK` 为布尔字样。
- **端口 4321 被占用**：先确认占用进程；不要直接对公网开放其他端口。
- **依赖 peer 冲突**：Astro 7.5.x 要求 `@astrojs/node@^11.5.0` 对应的 11.2.x；TypeScript 保持 6.0.3（不要升级 7.x，`@astrojs/svelte` / `@astrojs/check` 的 peer 尚不支持）。
