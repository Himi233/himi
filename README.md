# himi

Himi 个人站点的前端项目：全站 SSR（Astro 7 + Svelte 5 + TypeScript strict + Tailwind CSS 4；服务端请求经 ky 2.3 封装的共享 HTTP 客户端）。所有页面在请求时由 Node 服务端渲染；Node 作为 BFF 调用 `himi-api`；静态内容由 `himi-content` 经同步脚本物化后进入构建（不手改物化产物）。

> **状态（2026-12-31，S2 主题重写完成）**：基础设施第 2/3/3B/4 部分、S0 外观复刻、H2 静态图片与静态端点已上线；线上当前为 H2 release `20261231030914`（`main` `02ff8ce`；Node 容器 `web-ssr` 监听 `127.0.0.1:4321`，OpenResty 页面反代 + 静态直出）。**S2 已完成**：PR-A（构建期源码外移）、PR-B（样式与令牌归位）、PR-C（核心目录归位）、PR-D（页面薄壳）、PR-E1（i18n 统一）、PR-E2（站点/主题运行时迁入 `crosscutting/{site,theme}`）、PR-F1/F2a（共享壳层与客户端脚本迁入 `shared/ui/`）、PR-G1（顶层目录与 DDD 依赖规则固化）、PR-G2（关于页新分层）、H1（首页）、H2（文章/工具静态资源）、H3（旧主题退场）。当前代码：四个公开内容页 `/`、`/archive/`、`/tools/`、`/about/` 全部由 `modules/<name>/application/pages/*.astro` 渲染，外壳为 `shared/ui/layouts/AppLayout.astro`；旧 `himi-web` 主题目录、`scripts/theme/` 与兼容 shim 已全部删除。对外路由保持 `/tools/` 为工具页唯一主入口，`/projects/` 与 `/skills/` 返回 404；技能清单固定 `/about/#skills`。文章主数据源为 `himi-api`，接口未建前 `/archive/` 只呈空态。共享壳层与四个公开内容页均按请求语言（`zh-CN` / `en`）渲染；首版不启用更多语言。
>
> **治理（S1，2026-12-31）**：`Himi233/himi` 已转私有；`himi-content`、`himi-api`、`himi-deploy` 的 `infra/himi-v2` 已合并 main（`ade9356` / `47098de` / `2251bda`）；旧 `himi-web` 静态部署已清理并归档（服务器备份 `himi-web-static-releases-20261231.tar.gz`）。GitHub 免费账户的个人私有仓不支持分支保护/Rulesets（API 403），继续以人工流程执行 PR + CI；待维护者在“升级 GitHub Pro / 改为公开 / 维持私有 + 手工约束”之间决定。S2 完成后进入 S3（开源治理）前仍需确认剩余上游许可/第三方声明。

## 环境

- Node.js `26.13.0`（本机在 `C:\Program Files\nodejs`；默认 PATH 的 node 可能是 v22，请先切换）
- pnpm `11.28.2`

```powershell
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
node --version        # v26.13.0
pnpm.cmd --version    # 11.28.2
```

## 常用命令

```powershell
pnpm.cmd install
pnpm.cmd dev          # 本地开发服务器（http://127.0.0.1:4321）
pnpm.cmd check        # astro check + biome check
pnpm.cmd test         # Vitest
pnpm.cmd build        # 产出 dist/client（静态资源）+ dist/server（Node 入口）
pnpm.cmd start        # node --env-file-if-exists=.env ./dist/server/entry.mjs
pnpm.cmd content:sync # 校验并物化 himi-content（dev/check/test/build 前自动执行）
pnpm.cmd images:build # sharp 预生成 public/media/images/** 与 src/generated/images/manifest.ts（dev/check/test/build 前自动执行）
pnpm.cmd fonts:check  # 字体 woff2 与预算检查（build 末尾自动执行）
pnpm.cmd lint         # biome check
pnpm.cmd format       # biome format --write .
```

- `.env.example` 列出运行时环境变量；复制为 `.env` 后按需修改（`.env` 不入库）。
- 生产环境强制 `HOST=127.0.0.1`（只监听回环，由 OpenResty 反代）；默认 `PORT=4321`。

## 已实现路由

| 路由 | 现状 |
| --- | --- |
| `/` | 首页：Banner、站长简介与链接、最新文章区（当前空态）；`modules/home` |
| `/archive/` | 文章列表（主导航“文章”；当前空态，数据主源 `himi-api`，模块 7 接入）；`modules/articles` |
| `/tools/` | 工具页（内容仓 `projects` 配置与数据，`ToolCatalog.svelte` 展示分类筛选；唯一主入口，200）；`modules/tools` |
| `/about/` | 关于页：`spec/about.md` 服务端 Markdown 渲染 + 技能清单（`#skills` 锚点）；`modules/about` |
| `/projects/`、`/skills/` | 不提供（404；不保留旧链接/重定向，技能锚点在 `/about/#skills`） |
| `/healthz/` | Node 健康检查 JSON（`modules/system` 纯函数） |
| `/robots.txt` | 构建期预渲染（`src/pages/robots.txt.ts`，`prerender = true`）：`Disallow: /_astro/` 与 `Sitemap` |
| `/sitemap-index.xml`、`/sitemap-0.xml` | `@astrojs/sitemap` 构建期产物 |
| `/shell-styles/<sheet>.css`、`/widget-data/<name>.json` | 共享壳层样式/数据静态端点，构建期 `prerender` 到 `dist/client` |
| `/media/images/**` | 预生成的多宽度 WebP/AVIF（`public/media/`，gitignored） |
| `/_image` | 已关闭（不再使用 Astro 图片优化端点；Nginx 模板直接 404） |
| `/posts/<slug>/`、`/login`、`/register`、`/me`、`/admin/` | 尚未实现（业务开发阶段，模块 7 / 2 / 11 / 13） |

## 内容同步（himi-content → himi）

`himi-content` 是唯一内容源；本仓不手改 `src/generated/content/**`、`public/assets/**`、`public/content/**`。同步脚本在 `dev` / `build` / `check` / `test` 前自动执行；`start` 直接启动已构建产物：

```powershell
pnpm.cmd content:sync      # 校验并物化到 src/generated/content/、public/ 与 generated-user-config.ts
pnpm.cmd content:validate  # 只校验，不写文件
pnpm.cmd content:check     # 校验并比对磁盘产物是否与内容源一致（不写入）
```

- 内容仓默认路径 `../himi-content`；可用 `CONTENT_DIR` 或 `--content-dir <路径>` 覆盖。
- 配置白名单：`config/site.yaml`、`profile.yaml`、`projects.yaml`、`skills.yaml`、`music.yaml`、`footer.html`；其他配置文件当前不支持，新增支持须同步校验与文档。
- 数据：`data/*.ts` 在同步时按 Node 26 原生类型剥离加载并转为 JSON 校验落盘（`skills` / `projects` / `music` / `timeline` / `anime` / `compass` / `devices` / `friends` / `games`）。
- 映射：`content/**/*.md` → `documents.json`；`content/` 其他文件 → `public/content/`；`assets/**` → `public/assets/**`；`public/**` 原样进入 `public/**`；`config/*` 与 `data/*` → `src/generated/content/{config,data}/*.json`；配置同时物化为 `src/crosscutting/site/generated-user-config.ts`（站点/主题运行时读取，gitignored、不手改）；生成 `manifest.json`（源摘要、计数、文件清单）。
- CI 与单测不拉取真实内容仓，使用 `tests/fixtures/content/` 最小夹具（`CONTENT_DIR=tests/fixtures/content`）；真实内容由 `himi-content` 的校验 workflow 调用本仓可复用 `content-validate.yml`（`himi` 已私有：`himi-content` 使用 `THEME_REPO_TOKEN`，且 `himi` 的 Actions 访问权限设为 `user`），发布构建在可访问真实 `himi-content` 的环境执行。详见 [docs/architecture.md](docs/architecture.md) §5。

## 页面与主题终态（S2）

- 四个公开页全部为新分层：`modules/home/application/pages/HomePage.astro`、`articles/application/pages/ArticlesPage.astro`、`tools/application/pages/ToolsPage.astro`、`about/application/pages/AboutPage.astro`；`src/pages/*.astro` 只做路由薄壳与开关解析。
- 共享外壳唯一实现位于 `src/shared/ui/`：`layouts/AppLayout.astro`、顶栏/页脚/移动抽屉、侧栏、音乐栏、搜索、显示设置、右键菜单、横幅、分类栏、浮动控件、主题切换及客户端脚本；`crosscutting/site/navigation.ts` 是主导航唯一来源，`crosscutting/site/shell-config.ts` 负责渲染配置。
- 站点/主题运行时位于 `crosscutting/site/` 与 `crosscutting/theme/`，全局样式入口 `src/styles/global.css`，应用样式与令牌在 `src/styles/app/**`（`tokens.css`、`font-faces.css`、`markdown/**`）。`src/assets/fonts/Yozai-Medium.ttf` 入仓并保留字体子集化。
- 外观保留旧站的 Banner、侧栏、音乐栏、Swup 外壳与主题切换；旧主题组件、旧布局、旧工具与旧 Markdown 插件已删除，不提供兼容目录或旧别名。旧主题源码中移植/改写进新分层的样式与运行时部分，其上游版权和第三方声明仍需在 S3 开源前确认并补齐。

## 静态图片与静态端点（H2）

- 图片在构建期由 `scripts/images/build-static-images.mjs` 用 sharp 预生成多档 WebP / AVIF 到 `public/media/images/**`（gitignored，URL 前缀 `/media/images/`），并写出 `src/generated/images/manifest.ts`（同样 gitignored、不手改）。源图为内容仓物化后的 `public/assets/images/**`；`dev` / `check` / `test` / `build` 前自动执行，也可单独 `pnpm.cmd images:build`。
- 页面统一经 `src/shared/ui/media/static-images.ts` 的 `getStaticImageSet(src, widths)` 查 manifest，得到 `fallback` / `webpSrcset` / `avifSrcset` / 宽高；Banner、头像、音乐封面、文章卡片封面已接入。manifest 未命中时回退原图 URL，不调用 `getImage` 或 `/_image`。
- 档位（见脚本 `sourceProfiles`）：Banner 桌面 `1280/1600/1920`、移动 `640/828/1080`（WebP + AVIF）；头像 `128/256/384/512`、音乐封面 `64/128`、文章封面 `320/480/640`（WebP）；`og-cover` 跳过。
- `src/pages/shell-styles/[sheet].css.ts`、`src/pages/widget-data/[name].json.ts` 与 `src/pages/robots.txt.ts` 均 `export const prerender = true`，由构建期生成到 `dist/client`（页面本身仍为全站 SSR）。Nginx 模板（`../himi-deploy/deploy/frontend/nginx/conf.d/himi.conf.example`）为 `/media/`、`/shell-styles/`、`/widget-data/`、`/robots.txt`、`/sitemap-*.xml`、`/favicon.ico` 增加静态直出与缓存，`/_image` 与公网 `/healthz` 直接 404，其余静态后缀 `try_files $uri =404`（不回退 Node）。

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Node 监听地址；生产只允许回环 |
| `PORT` | `4321` | Node 监听端口 |
| `HIMI_API_BASE_URL` | `http://127.0.0.1:8080` | `himi-api` 基址（内部网络）；服务端读取 |
| `HIMI_API_MOCK` | `false` | 开启 API mock（仅开发/测试，不发网络请求） |
| `NODE_ENV` | `development` | 设为 `production` 时启用生产校验与日志级别 |

## 目录

`src/` 顶层目录固定为 `assets/`、`crosscutting/`、`generated/`、`host/`、`modules/`、`pages/`、`shared/`、`styles/`，根文件仅 `env.d.ts`、`middleware.ts`；由 `tests/unit/architecture.test.ts` 的终态断言（`TARGET_SRC_*` 与禁用目录/别名检查）锁定，见 [docs/architecture.md](docs/architecture.md) §2。

```text
src/
  pages/                    Astro 路由薄壳（index/archive/tools/about、404/500、静态端点）
  middleware.ts             请求入口横切：requestId、服务装配、locale、守卫、安全响应头
  host/                     组合根：runtime.ts 定义 RuntimeDependencies，services.ts 组装 Services
  modules/                  业务模块：home / articles / tools / about / system
    <name>/application/     service（用例编排/ViewModel）、pages/*.astro（页面组合）、components（Svelte 岛）
    <name>/domain/          模型、纯规则、端口接口（ports.ts，按需）
    <name>/infrastructure/  端口 adapter（外部能力存在时；调用 himi-api 统一用共享 HttpClient）
    <name>/index.ts         模块公开出口与装配工厂（存在 infrastructure 时必需）
  shared/ui/                通用 UI/共享壳层：layouts/{BaseLayout,AppLayout}、atoms（Icon 等）、molecules/ThemeToggle、organisms（TopAppBar、Footer、SideBar、MusicSidebar、Search、DisplaySettings、RouteProgress 等）、scripts/、media/static-images.ts、layouts/styles/{app,textures}.css
  shared/infrastructure/    共享基础设施（http/client.ts 基于 ky；唯一允许 import ky 的目录）
  shared/contracts/         共享契约（ProblemDetails、分页、健康检查响应、API_PATH 等）
  crosscutting/             i18n / logger / error / guards / 站点与主题运行时 / content
  crosscutting/i18n/        translate/translator + dictionaries/{zh-CN,en}.ts 与 locale 解析
  crosscutting/site/        站点与主题运行时：types/constants/icon/config-overlay/site-config/expressive-code-config/fonts/shell-config/navigation/generated-user-config.ts（物化）
  crosscutting/theme/       主题运行时：mc-types/mc-utils/preferences-storage/theme-utils/setting-utils/default-scheme-style
  crosscutting/content/     内容读取层：生成 JSON 的类型化入口、资源 URL、服务端 Markdown 渲染
  generated/content/        物化产物（gitignored，只由 content:sync 生成）
  generated/images/         manifest.ts（gitignored，只由 images:build 生成）
  styles/                   新层全局样式入口：global.css + app/**（tokens.css、font-faces.css、markdown/**）
  assets/fonts/             入仓字体（长期保留，Yozai-Medium.ttf）
scripts/                    仅 content/、images/、fonts/ 构建与环境脚本
build/integration/          仅 index.ts（集成装配）、fonts.ts、icons.ts、vite/icon/collections.ts（只服务构建）
tests/unit/                 Vitest（config、i18n、guards、http client、架构边界、content pipeline、static images、模块用例等）
  fixtures/content/         CI/单测用最小内容夹具（非真实内容）
docs/                       ADR 与开发指南
public/                     favicon、site.webmanifest 等；assets/ 与 content/ 由内容同步物化，media/ 由 images:build 生成
```

依赖规则、请求生命周期与扩展方式见 [docs/architecture.md](docs/architecture.md)。

> **架构约束（S2 PR-G1 起）**：出站端口仅在模块存在外部能力/可替换数据边界时定义在 `domain/ports.ts`；`application` 通过工厂构造参数接收端口，`infrastructure` 用共享 `HttpClient`（ky）实现；有 `infrastructure/` 的模块必须同时有 `domain/ports.ts` 与 `index.ts` 装配工厂，`host` 组合根只经模块公开工厂装配，页面从 `Astro.locals.services` 取服务。`application` 不依赖 infrastructure/HTTP，纯静态内容与 `/healthz` 不造空端口；服务端 DI 不用 Svelte `setContext`/`getContext`，请求级数据显式传入。`modules/`、`shared/`、`crosscutting/`、`host/` 不得 import `build/**`、旧主题目录或旧别名；`@iconify/svelte` 与 `Icon.astro` 统一到唯一实现 `src/shared/ui/atoms/Icon.svelte`。

## 文档

- 仓内：[docs/architecture.md](docs/architecture.md)、[docs/development.md](docs/development.md)、[docs/legacy-routes.md](docs/legacy-routes.md)、[DESIGN.md](DESIGN.md)、[AGENTS.md](AGENTS.md)
- 工作区基线（上级目录）：`Himi产品需求分析.md`（v2.0）、`Himi基础设施交接.md`、`Himi接口契约.md`（v0.2）、`基础设施搭建范式.md`

## 许可

[MIT](LICENSE) © 2026 Himi233

> 注：S2 已删除恢复自 `himi-web`（LyraVoid/Shirone，MIT）的旧主题文件；新分层中移植/改写的样式与运行时仍可能包含上游或第三方代码，其版权、许可与第三方声明需在开源（S3）前逐项确认并补齐（参考 `../himi-web/LICENSE`、`NOTICE.md`、`THIRD_PARTY_NOTICES.md`）。
