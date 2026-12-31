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
- 页面统一经 `src/shared/utils/static-images.ts` 的 `getStaticImageSet(src, widths)` 读取候选（Banner / Profile / MusicSidebar / PostCard）；未命中回退原图或 `resolveImageAsset`。不再调用 Astro `getImage`，也没有 `/_image` 链接；新增图片源或档位要同步脚本、页面 widths 与 `tests/unit/static-images.test.ts`，并更新 `docs/architecture.md` §5.2。
- `shell-styles/[sheet].css.ts`、`widget-data/[name].json.ts`、`robots.txt.ts` 均 `prerender = true`：构建后位于 `dist/client/shell-styles/`、`dist/client/widget-data/`、`dist/client/robots.txt`。页面路由仍全部 SSR；不要把这些 `prerender` 推广到页面。
- 本地验证：`pnpm.cmd build` 后 `node dist/server/entry.mjs`，首页 HTML 中 `/_image` 计数应为 0、`/media/images/` 引用存在；`/robots.txt`、`/shell-styles/<hash>.css`、`/widget-data/calendar.json` 返回 200。Nginx 模板同步见 `../himi-deploy/deploy/frontend/nginx/conf.d/himi.conf.example`。

## 主题同步与公共内容页（restore-theme 过渡态；S2 重写进行中）

- **旧主题恢复**：`restore-theme` 分支从 `himi-web`（MIT，上游 Shirone）恢复了旧主题源码并接管公共页面渲染（旧主题外壳、音乐栏、Swup、主题切换随之恢复）。S2 已完成：PR-B 样式/令牌归位 `src/styles/theme/`（Biome 排除旧主题目录）；PR-C `src/utils`→`src/shared/utils`、`src/types`→`src/shared/types`、`src/constants`→`src/shared/constants`、`src/config`→`src/crosscutting/config/legacy`（别名 `@utils/`、`@constants/` 改指新路径，新增 `@config/`），旧主题 i18n 在 `src/crosscutting/i18n/legacy/`（仅 en/zh_CN）；PR-D 页面组合迁入 `src/modules/<name>/application/pages/*.astro`，`src/pages/{index,archive,tools,about}.astro` 改为薄壳。这些旧主题路径均在 `tests/unit/architecture.test.ts` 的 `LEGACY_DIRECTORIES` 只减不增清单内，逐页重写完成后删除；过渡期 4 个模块页面在 `LEGACY_MODULE_PAGE_ALLOWLIST` 中（只减不增），`pages/{about,tools}.astro` 暂留 `LEGACY_PAGE_ALLOWLIST`（仅配置开关 import）。
- **theme:sync**：`scripts/theme/sync.mjs` 物化 `src/content/`、`src/data/`、`src/user/user-config.ts`、`src/assets/images/`、`src/crosscutting/config/legacy/FooterConfig.html`（不手改）；`src/assets/fonts/`（如 Yozai-Medium.ttf）入仓。站点/配置覆盖经 `src/user/user-config.ts` 合并旧主题 `src/crosscutting/config/legacy/*` 默认值与 himi-content 白名单配置。
- **路由**：`/`（首页）、`/archive/`（文章空态）、`/tools/`（工具页唯一主入口）、`/about/`（关于 + `#skills` 锚点）、`/healthz`；`/projects/` 与 `/skills/` 不设路由（404，无重定向；用户 2026-12-31 选方案 1）。`src/pages/{index,archive,tools,about}.astro` 为薄壳，分别渲染 `modules/<name>/application/pages/{HomePage,ArticlesPage,ToolsPage,AboutPage}.astro`；PR-D 过渡期这些模块页面仍由旧主题组件渲染（工具页为旧主题 `ProjectSection`），重写完成一页即从 `LEGACY_MODULE_PAGE_ALLOWLIST` 移除。`src/pages/projects.astro`、`skills.astro` 已删除。
- **数据来源**：旧主题页面经 `src/shared/utils/feature-data` 等旧主题工具读取 `theme:sync` 生成的 `src/data`/`src/content`；`himi-content` 仍是唯一内容源（`content:sync`）。文章在 `himi-api` 接口未建前只呈空态（PRD DATA-06/DATA-07；文章真实数据在模块 7 接入）。
- **i18n 限制**：旧主题 i18n 在 `src/crosscutting/i18n/legacy/`，语言取生成后的站点配置（当前 `zh_CN`），运行时 `en` 切换尚未恢复（S2 重写后统一到 `src/crosscutting/i18n` 新层 + `Accept-Language`）；新分层代码/测试仍使用 `src/crosscutting/i18n/index.ts` 的双语字典。`tests/unit/architecture.test.ts` 锁定 legacy 子目录为旧主题存量，`modules/`、`shared/`、`crosscutting/`（legacy 之外）、`host/` 不得引用它。
- **测试夹具**：`tests/fixtures/content/` 含 `content/spec/about-illustration.webp`，因此内容管线夹具的 `publicFiles` 期望为 1 个文件（`content/spec/about-illustration.webp`）。
- 新增/调整公开页面时同步更新 `docs/legacy-routes.md`、`README.md` 路由表与本文件；新分层文案必须同时补 `zh-CN`/`en` 字典。

## 分层与目录

见 `docs/architecture.md` §2–§3 与 `src/modules/README.md`。要点：

- `src/pages` 只做薄壳（路由解析与守卫开关）；页面组合放 `modules/<name>/application/pages/`，交互岛放 `application/components/`；PR-D 过渡期这些模块页面仍受 `LEGACY_MODULE_PAGE_ALLOWLIST` 约束渲染旧主题，重写后删除白名单条目；
- 只有基础设施层发外部 HTTP；浏览器只与本站同源交互；
- 模块出站端口定义在 `domain`，`application` 通过注入的端口调用，`infrastructure` 用共享 `HttpClient`（ky）实现；业务层不得直接 `import "ky"` 或调用 `fetch`；
- 跨模块经 `shared/contracts` 或模块 `index.ts`；
- 不手改 `dist/`、`.astro/`。

## i18n

- 新分层：文案 key 在 `src/crosscutting/i18n/index.ts` 中由 `zh-CN` 字典推导类型；`en` 必须覆盖同一组 key（`satisfies` 在类型检查时约束）；新增 key 同时改 `src/crosscutting/i18n/dictionaries/zh-CN.ts` 与 `en.ts`，使用 `translate(locale, key)` / `translator(locale)`；语言由 middleware 从 `Accept-Language` 解析并放入 `Astro.locals.locale`。
- 过渡态（restore-theme）：旧主题页面使用 `src/crosscutting/i18n/legacy/`（旧主题字典 `en.ts`/`zh_CN.ts`，当前按站点配置 `lang = zh_CN` 渲染；`@i18n/*` 别名指向它）；运行时 `Accept-Language: en` 尚未切换旧主题界面，S2 重写时统一到新 `crosscutting/i18n`。legacy 目录以外的 `src/i18n` 已不存在。

## 测试

- `tests/unit/`：vitest，覆盖 config、i18n、guards、HTTP 客户端（ky：成功/ProblemDetails/GET 重试与 POST 不重试/网络/超时/204/非法 JSON/mock）、架构边界静态检查（`architecture.test.ts`，含 ky 仅允许在 `shared/infrastructure/http/`）与内容同步（`content-pipeline.test.ts`、`content-loader.test.ts`、`content-assets.test.ts`）。
- 公共内容页与 Markdown 测试：`pages.test.ts`（首页 Banner/简介/最新文章区、文章空态、工具映射、关于技能分组）、`content-markdown.test.ts`（图片改写/alt/loading、外链 `noopener noreferrer`、站内链接、原始 HTML 转义）、`static-images.test.ts`（H2：key 归一化 / 档位过滤 / 无 `/_image` 候选）；当前共 12 文件 61 项测试（含内容管线夹具 `about-illustration.webp`、工具页文案/路由变更适配、旧主题过渡棘轮、legacy i18n 隔离与 PR-D 页面薄壳/模块页面白名单断言）。
- 运行：`pnpm.cmd test`。HTTP 测试一律注入 `fetchImpl`（经 ky 的 `fetch` 选项），禁止访问真实网络。
- 字体：`pnpm.cmd fonts:check` 在 build 末尾自动执行，扫描 `dist` 下 `.html/.css/.mjs/.js` 中的 `url(...)` 字体引用并在 `dist/client` 解析（纯 SSR 的 `@font-face` 内联在 server chunk），校验无远程/未压缩字体与预算；当前 4 个 woff2 共 305.4 KB（预算 6144 KB）。
- Playwright 未加入项目依赖；本地外观验收使用缓存中的 playwright-core + Edge headless（截图见 artifacts `20261231-Himi样式还原/screenshots`）。
- PR-D 页面薄壳验证：`pnpm.cmd check`（Astro 0 errors；Biome 1 info `src/shared/utils/emoji-input.ts:295`）、`pnpm.cmd test`（12 文件 61 项通过）、`pnpm.cmd build`（成功，字体 317.7 KB / 6144 KB 预算）；本地 SSR 冒烟 `/`、`/archive/`、`/tools/`、`/about/`、`/healthz/`、`/robots.txt`、`/widget-data/calendar.json` 200；`/projects/`、`/skills/`、`/nope/` 404；四页壳标记（音乐栏 31 个元素、Swup 容器、导航 首页/文章/工具/关于）齐全。截图与基线差异归因：S0 前基线导航文案（现为 首页/文章/工具/关于）与工具页标题/计数（工具、2 个工具）的有意改名；其余 y474–566 banner 区为横幅动画时序噪声。

## 新增模块（速查）

1. 先改 `../Himi接口契约.md`；
2. `src/modules/<name>/{domain,infrastructure,application,index.ts}`；
3. `src/pages/<route>.astro` 薄壳；
4. 需要守卫的路由登记 `src/crosscutting/guards/guards.ts` 的 `ROUTE_GUARDS`；
5. 两个语言字典同步 key；
6. 补测试 + `pnpm.cmd check && pnpm.cmd test && pnpm.cmd build`；
7. 同步文档。

## CI

`.github/workflows/ci.yml` 在 `push main`、`pull_request → main`、`workflow_dispatch` 运行：`pnpm install --frozen-lockfile` → `pnpm check` → `pnpm test` → `pnpm build`（Node 26.13.0，ubuntu-24.04），`CONTENT_DIR=tests/fixtures/content`（公共仓不拉私有内容仓）。**只校验，不部署**。`.github/workflows/content-validate.yml` 是供 `himi-content` 的 `workflow_call` 可复用校验流程（只运行 `pnpm content:validate`）。

## 常见问题

- **`astro: command not found` / 版本不符**：确认已执行 `pnpm.cmd install` 且 PATH 中 node 为 26.13.0。
- **`loadConfig` 报 `CONFIG_INVALID`**：检查 `PORT` 为 1–65535 整数、`HIMI_API_BASE_URL` 为 http(s) URL、`NODE_ENV=production` 时 `HOST=127.0.0.1`、`HIMI_API_MOCK` 为布尔字样。
- **端口 4321 被占用**：先确认占用进程；不要直接对公网开放其他端口。
- **依赖 peer 冲突**：Astro 7.5.x 要求 `@astrojs/node@^11.5.0` 对应的 11.2.x；TypeScript 保持 6.0.3（不要升级 7.x，`@astrojs/svelte` / `@astrojs/check` 的 peer 尚不支持）。
