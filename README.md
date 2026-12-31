# himi

Himi 个人站点的前端项目：全站 SSR（Astro 7 + Svelte 5 + TypeScript strict + Tailwind CSS 4；服务端请求经 ky 2.3 封装的共享 HTTP 客户端）。所有页面在请求时由 Node 服务端渲染；Node 作为 BFF 调用 `himi-api`；静态内容由 `himi-content` 经同步脚本物化后进入构建（不手改物化产物）。

> **状态（2026-12-31，S2 重写进行中；H2 静态图片与静态端点已上线）**：基础设施第 2/3/3B/4 部分、S0 外观还原与图片热修（H）已完成并上线——H2 前线上 `current` → release `20261231030914`（`main` `02ff8ce`；Node 容器 `web-ssr` 监听 `127.0.0.1:4321`，OpenResty 页面反代 + 静态直出；镜像已含 `client/` 供 Astro `/_image/` 自取源图，Nginx 直出 `/favicon/` 与 `/site.webmanifest`）。**H2**：站点图片改为构建期由 `scripts/images/build-static-images.mjs` 用 sharp 预生成多宽度 WebP/AVIF 到 `public/media/images/**`（`/media/...` 静态直出），页面不再使用 Astro `/_image` 优化端点；`shell-styles`、`widget-data`、`robots.txt` 改为构建期 `prerender` 静态文件，Nginx 模板同步补齐静态直出与 `^~ /api/`（线上发布记录见 `../himi-deploy/docs/deployment.md`）。本版为“最大程度还原旧站外观”的过渡态：恢复旧 `himi-web` 的主题组件/样式/音乐栏/Swup 与主题切换；对外路由为首页 `/`、文章 `/archive/`（空态）、工具 `/tools/`（唯一主入口）、关于 `/about/`（`#skills`）与 `/healthz`；`/projects/` 与 `/skills/` **不提供（404）**，不设重定向。PR-F1 已把顶栏、页脚与移动抽屉重写为 `src/shared/ui/` 新分层共享组件；PR-F2a 已把应用布局（`src/shared/ui/layouts/AppLayout.astro`）与内容壳层（侧栏/音乐栏/搜索/显示设置/右键菜单/横幅/分类栏/浮动控件与客户端脚本）重写为 `src/shared/ui/` 共享实现，旧 `src/layouts/{Layout,MainGridLayout}.astro` 与旧壳层组件已删除。共享壳层与新分层关于页按请求语言（`zh-CN`/`en`）渲染；其余旧主题内容区仍取站点配置（zh_CN），运行时 `en` 全站切换待逐页重写完成。**S2 重写进度**：PR-A（构建期源码外移）、PR-B（样式/令牌归位）、PR-C（核心目录归位）、PR-D（页面薄壳——`src/pages/*.astro` 只做路由与守卫开关，页面组合在 `modules/<name>/application/pages/*.astro`，过渡期内容区仍渲染旧主题）、PR-E1（i18n 统一：旧主题兼容 `i18n()` 与新层 `translate()` 共用同一套 `zh-CN`/`en` 字典，删除 `i18n/legacy/`）、PR-E2（站点/主题运行时迁至 `src/crosscutting/site/` 与 `src/crosscutting/theme/`，旧路径仅留兼容 shim，`src/shared/constants/`、`src/user/` 与 `@constants/` 别名已删除）、PR-F1（旧主题外壳 `TopAppBar`/`Footer`/`SiteNavigationDrawer`/`FooterBar` 重写为 `src/shared/ui/` 共享组件；顶部导航统一来自 `crosscutting/site/navigation.ts`）、PR-F2a（应用布局 `AppLayout`、侧栏/音乐/搜索/显示设置/右键菜单/横幅/分类栏/浮动控件及页面脚本迁入 `src/shared/ui/`；页面改用 `AppLayout`；旧布局与旧壳层组件已删除）与 PR-G2（关于页重写为新分层：`AboutPage.astro` + `SkillSection.svelte`，`domain/model.ts` 定义 `AboutContent`、`domain/ports.ts` 定义 `AboutGateway`，由 adapter 读取内容，旧主题 Markdown/SkillCard/SkillSection 已删除）已完成；后续逐页重写并最终删除旧主题代码。文章主数据源为 `himi-api`，接口未建前只呈空态。
>
> **治理（S1，2026-12-31）**：`Himi233/himi` 已转私有；`himi-content`、`himi-api`、`himi-deploy` 的 `infra/himi-v2` 已合并 main（`ade9356` / `47098de` / `2251bda`）；旧 `himi-web` 静态部署已清理并归档（服务器备份 `himi-web-static-releases-20261231.tar.gz`）。GitHub 免费账户的个人私有仓不支持分支保护/Rulesets（API 403），`main` 保护暂无法启用，继续以人工流程执行 PR + CI；待维护者在“升级 GitHub Pro / 改为公开 / 维持私有+手工约束”之间决定。S2（旧主题重写进新分层）进行中——PR-A/B/C/D/E1/E2/F1/F2a 已完成并合入 main；S3（开源治理）尚未开始。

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
pnpm.cmd theme:sync   # 过渡期：旧主题数据/文本/图片物化与站点覆盖合并（dev/check/test/build 前自动执行）
pnpm.cmd images:build # 构建期静态图片：sharp 生成 public/media/images/** 与 src/generated/images/manifest.ts（dev/check/test/build 前自动执行）
pnpm.cmd fonts:check  # 字体子集与预算检查（build 末尾自动执行；扫描纯 SSR server chunk 内联 @font-face）
pnpm.cmd lint         # biome check
pnpm.cmd format       # biome format --write .
```

- `.env.example` 列出运行时环境变量；复制为 `.env` 后按需修改（`.env` 不入库）。
- 生产环境强制 `HOST=127.0.0.1`（只监听回环，由 OpenResty 反代）；默认 `PORT=4321`。
- 不要直接访问线上接口；本地验证优先用回环地址。

## 已实现路由（restore-theme 过渡态）

| 路由 | 现状 |
| --- | --- |
| `/` | 首页：Banner（内容仓 `site.yaml` 的 `banner.images` 与 `homeText`）、站长简介与链接、最新文章区（当前空态） |
| `/archive/` | 文章列表（主导航“文章”；当前空态，文章来自 `himi-api`，模块 7 接入） |
| `/tools/` | 工具页（读取内容仓 `projects` 配置与数据，分类筛选在浏览器端完成；唯一主入口，200） |
| `/projects/` | 不提供（404；不保留旧链接） |
| `/about/` | 关于页：新分层渲染 `content/spec/about.md` + 技能数据（`#skills` 锚点；PR-G2） |
| `/skills/` | 不提供（404；技能清单固定在 `/about/#skills`） |
| `/healthz` | Node 健康检查 JSON |
| `/robots.txt` | 构建期预渲染（`src/pages/robots.txt.ts`，`prerender = true`）：`Disallow: /_astro/` 与 `Sitemap` |
| `/sitemap-index.xml`、`/sitemap-0.xml` | `@astrojs/sitemap` 构建期产物 |
| `/shell-styles/<sheet>.css`、`/widget-data/<name>.json` | 旧主题静态端点，构建期 `prerender` 到 `dist/client` |
| `/media/images/**` | H2 预生成的多宽度 WebP/AVIF（`public/media/`，gitignored；构建时生成） |
| `/_image` | 已关闭（不再使用 Astro 图片优化端点；Nginx 模板直接 404） |
| `/posts/<slug>/`、`/login`、`/register`、`/me`、`/admin/` | 尚未实现（业务开发阶段，模块 7 / 2 / 11 / 13） |

## 内容同步（himi-content → himi）

`himi-content` 是唯一内容源；本仓不手改 `src/generated/content/**`、`public/assets/**`、`public/content/**`。同步脚本在 `dev` / `build` / `check` / `test` 前自动执行：

```powershell
pnpm.cmd content:sync      # 校验并物化到 src/generated/content/ 与 public/
pnpm.cmd content:validate  # 只校验，不写文件
pnpm.cmd content:check     # 校验并比对磁盘产物是否与内容源一致（不写入）
```

- 内容仓默认路径 `../himi-content`；可用 `CONTENT_DIR` 或 `--content-dir <路径>` 覆盖。
- 配置白名单：`config/site.yaml`、`profile.yaml`、`projects.yaml`、`skills.yaml`、`music.yaml`、`footer.html`；旧 `himi-web` 的其他配置文件（导航、评论等）**当前不支持**，新增支持须同步校验与文档。
- 数据：`data/*.ts` 在同步时按 Node 26 原生类型剥离加载并转为 JSON 校验落盘（`skills` / `projects` / `music` / `timeline` / `anime` / `compass` / `devices` / `friends` / `games`）；旧 `himi-web` 的 `@/types/*` 类型导入在同步时被剥离，不进入本仓。
- 映射：`content/**/*.md` → `documents.json`；`content/` 其他文件 → `public/content/`；`assets/**` → `public/assets/**`；`public/**` 原样进入 `public/**`；`config/*` 与 `data/*` → `src/generated/content/{config,data}/*.json`；生成 `manifest.json`（源摘要、计数、文件清单）。
- CI 与单测不拉取真实内容仓，使用 `tests/fixtures/content/` 最小夹具（`CONTENT_DIR=tests/fixtures/content`）；真实内容由 `himi-content` 的校验 workflow 调用本仓可复用 `content-validate.yml`（`himi` 已私有：`himi-content` 使用 `THEME_REPO_TOKEN`，且 `himi` 的 Actions 访问权限设为 `user`），发布构建在本机/发布环境用真实 `himi-content` 执行。详见 [docs/architecture.md](docs/architecture.md) §5。

## 主题同步（过渡期 restore-theme）

- 为最大程度保留旧站外观，从 `himi-web`（MIT，上游 Shirone）恢复了旧主题源码并恢复音乐栏、Swup 外壳与主题切换；旧主题目录已从 Biome 检查中排除。S2 已归位：PR-B 样式与设计令牌集中在 `src/styles/theme/`（`tokens.css`），`src/styles/global.css` 为分层入口；PR-C `src/utils`→`src/shared/utils`、`src/types`→`src/shared/types`、`src/constants`→`src/shared/constants`、`src/config`→`src/crosscutting/config/legacy`，构建期集成与 Markdown 插件在 `build/integration`、`build/plugins`；PR-E2 将站点与主题运行时迁至 `src/crosscutting/site/`（types/constants/icon/config-overlay/site-config/expressive-code-config/fonts/shell-config）与 `src/crosscutting/theme/`（mc-types/mc-utils/preferences-storage/theme-utils/setting-utils/default-scheme-style），删除 `src/shared/constants/` 与 `src/user/`，旧路径仅保留兼容 shim（`shared/types/{config,textureConfig}.ts`、`shared/utils/{config-overlay,static-images}.ts`、`crosscutting/config/legacy/{siteConfig,expressiveCodeConfig}.ts`，均用相对 `.ts` 导入）；PR-E1 i18n 统一到 `src/crosscutting/i18n/`；PR-F2a 将应用布局、侧栏、音乐栏、搜索、显示设置、右键菜单、横幅、分类栏、浮动控件及壳层脚本迁入 `src/shared/ui/`，删除旧 `src/layouts/{Layout,MainGridLayout}.astro` 与旧壳层组件；`src/components` 中其余内容组件仍为只减不增存量。
- `scripts/theme/sync.mjs` 在 `dev`/`build`/`check`/`test` 前物化旧主题依赖的内容：`src/content`、`src/data`、`src/crosscutting/site/generated-user-config.ts`、`src/assets/images`、`src/crosscutting/config/legacy/FooterConfig.html`（这些目录/文件不手改；`src/assets/fonts/` 入仓）。
- S2 PR-D：`src/pages/{index,archive,tools,about}.astro` 改为路由薄壳，页面组合迁入 `modules/<name>/application/pages/*.astro`；PR-G2 已完成关于页的新分层重写（`modules/about/application/pages/AboutPage.astro` + `SkillSection.svelte`、`about` 端口与 adapter），其余首页/文章/工具 3 个模块页面仍渲染旧主题并被 `tests/unit/architecture.test.ts` 的 `LEGACY_MODULE_PAGE_ALLOWLIST` 锁定（只减不增，重写完成一页即移除条目）；旧主题目录为过渡态，最终删除。
- 已知限制：共享壳层（顶栏/页脚/抽屉/侧栏/音乐栏等）按请求 locale 渲染 zh-CN/en；旧主题内容区文案仍由站点配置（当前 zh_CN）决定，运行时 `en` 全站切换待内容区重写；恢复的旧主题源码的许可与第三方声明需随重写补齐。

## 静态图片与静态端点（H2）

- 图片在构建期由 `scripts/images/build-static-images.mjs` 用 sharp 预生成多档 WebP / AVIF 到 `public/media/images/**`（gitignored，URL 前缀 `/media/images/`），并写出 `src/generated/images/manifest.ts`（同样 gitignored、不手改）。`dev` / `check` / `test` / `build` 前自动执行；也可单独 `pnpm.cmd images:build`。
- 页面统一经 `src/shared/ui/media/static-images.ts` 的 `getStaticImageSet(src, widths)` 查 manifest（旧 `src/shared/utils/static-images.ts` 仅兼容 shim），得到 `fallback` / `webpSrcset` / `avifSrcset` / 宽高；Banner、头像、音乐封面、文章卡片封面已接入。manifest 未命中时回退原图 URL 或 `resolveImageAsset`，不再调用 `getImage`，因此运行时不需要 `/_image`，也不依赖容器内 `/app/client` 自取源图。
- 档位（见脚本 `sourceProfiles`）：Banner 桌面 `1280/1600/1920`、移动 `640/828/1080`（WebP + AVIF）；头像 `128/256/384/512`、音乐封面 `64/128`、文章封面 `320/480/640`（WebP）；`og-cover` 跳过。
- `src/pages/shell-styles/[sheet].css.ts`、`src/pages/widget-data/[name].json.ts` 与新增 `src/pages/robots.txt.ts` 均 `export const prerender = true`，由构建期生成到 `dist/client`（页面本身仍为全站 SSR）。Nginx 模板（`../himi-deploy/deploy/frontend/nginx/conf.d/himi.conf.example`）为 `/media/`、`/shell-styles/`、`/widget-data/`、`/robots.txt`、`/sitemap-*.xml`、`/favicon.ico` 增加静态直出与缓存，`/_image` 与公网 `/healthz` 直接 404，其余静态后缀 `try_files $uri =404`（不回退 Node）。

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Node 监听地址；生产只允许回环 |
| `PORT` | `4321` | Node 监听端口 |
| `HIMI_API_BASE_URL` | `http://127.0.0.1:8080` | `himi-api` 基址（内部网络）；服务端读取 |
| `HIMI_API_MOCK` | `false` | 开启 API mock（仅开发/测试，不发网络请求） |
| `NODE_ENV` | `development` | 设为 `production` 时启用生产校验与日志级别 |

## 目录

`src/` 目标顶层目录为 `assets/`、`crosscutting/`、`generated/`、`host/`、`modules/`、`pages/`、`shared/`、`styles/`，根文件为 `env.d.ts`、`middleware.ts`；当前过渡存量顶层 `components/`、`content/`、`data/` 与旧根文件只减不增（清单与目标由 `tests/unit/architecture.test.ts` 的 `TARGET_SRC_*`/`LEGACY_*` 锁定，见 `docs/architecture.md` §2）。

```text
src/
  pages/                    Astro 路由薄壳（解析路由与配置开关守卫，渲染 modules/<name>/application/pages/*.astro）
  middleware.ts             请求入口横切
  host/                     组合根：runtime.ts 定义 RuntimeDependencies，services.ts 传给模块工厂并组装 Services（配置/日志/HTTP 与模块服务）
  modules/                  公共内容模块 home / articles / tools / about（application/pages 为页面组合，PR-D 过渡期仍渲染旧主题；含 domain/ports.ts 与 index.ts 装配工厂的模块遵循 DDD 依赖倒置）；system（/healthz）
  shared/ui/                通用 UI/共享壳层：layouts/{BaseLayout,SiteLayout,AppLayout}、atoms/{Icon,FooterBar,ConfigCarrier,ImageFallback,UmamiRuntime}、molecules/ThemeToggle、organisms/{TopAppBar,Footer,SiteNavigationDrawer,SideBar,BannerStage,CategoryBar,ContextMenu,DisplaySettings,FloatingControls,LightDarkSwitch,RouteProgress,Search,Snackbar}、music/、sidebar/、overlay/、scripts/、media/static-images.ts、layouts/styles/{app,textures}.css（PR-F1/F2a）
  shared/infrastructure/    共享基础设施（基于 ky 的 HTTP 客户端，唯一允许 import ky 的目录）
  shared/contracts/         共享契约（ProblemDetails、分页、健康检查响应）
  shared/{types,utils}/    PR-C 归位的旧主题存量；PR-E2/F2a 后 types/config、types/textureConfig、utils/config-overlay、utils/static-images 仅为兼容 shim（H2 静态图片实现位于 shared/ui/media/static-images.ts）
  crosscutting/             config / i18n / logger / error / guards / http headers / site / theme / content
  crosscutting/config/legacy/  旧主题配置（PR-C 由 src/config 迁入；siteConfig/expressiveCodeConfig 为 PR-E2 兼容 shim）
  crosscutting/i18n/           统一 i18n（PR-E1）：index.ts + dictionaries/{zh-CN,en}.ts + 旧主题兼容运行时（active-locale.ts、i18nKey.ts、locales.ts、translation.ts）
  crosscutting/site/           站点配置运行时（PR-E2）：types.ts、constants.ts、icon.ts、config-overlay.ts、site-config.ts、expressive-code-config.ts、generated-user-config.ts（物化产物，gitignored）
  crosscutting/theme/          主题运行时（PR-E2）：mc-types.ts、mc-utils.ts、preferences-storage.ts、theme-utils.ts、setting-utils.ts、default-scheme-style.ts
  crosscutting/content/     内容读取层：生成 JSON 类型化入口、manifest、资源 URL 解析、服务端 Markdown 渲染（markdown-it）
  generated/content/        机器生成区（gitignored，只由 content:sync 生成）
  generated/images/manifest.ts  机器生成区（gitignored，只由 images:build 生成）
  styles/                   新层全局样式入口（global.css + 语义令牌，与 DESIGN.md 同步）
  styles/theme/             过渡期旧主题样式与 tokens.css（S2 重写后删除）
  content/                  过渡期主题物化文本（theme:sync 生成，逐页重写后删除）
  data/                     过渡期主题物化数据（theme:sync 生成，逐页重写后删除）
  assets/fonts/             入仓字体（长期保留，Yozai-Medium.ttf）
  assets/images/            过渡期主题图片（theme:sync 生成，逐页重写后删除）
  components/               旧主题内容组件（过渡存量，逐页重写后删除；旧 layouts 已由 shared/ui/layouts/AppLayout.astro 取代）
scripts/content/            内容同步：pipeline.mjs（校验/构建产物）与 sync.mjs（CLI）
scripts/theme/              过渡期旧主题物化与站点覆盖合并
scripts/images/             静态图片构建：build-static-images.mjs（sharp → public/media/images/** + manifest）
scripts/fonts/              字体子集与预算检查
build/integration、build/plugins  构建期源码（不进浏览器/SSR 运行时）
tests/unit/                 Vitest 单元测试
  fixtures/content/         CI/单测用最小内容夹具（非真实内容）
docs/                       架构与开发文档
```

说明：`src/components`、`src/styles/theme/**` 旧样式、`src/shared/{types,utils}`（PR-C 迁入的剩余旧主题存量）、`src/crosscutting/config/legacy`（PR-C 迁入）、构建期 `build/integration`、`build/plugins`，以及 `src/content.config.ts`、`src/env-legacy.d.ts`、`src/global.d.ts`、`public/favicon/`、`public/site.webmanifest` 为 restore-theme 从旧 `himi-web` 恢复的过渡代码（`LEGACY_DIRECTORIES` 只减不增清单）；`src/crosscutting/site`、`src/crosscutting/theme` 与 i18n 已统一到新分层（PR-E1/E2），旧主题组件直接引用它们，旧路径 shim 仅用于兼容；PR-F1/F2a 的新壳层位于 `src/shared/ui/`；`scripts/theme/sync.mjs` 负责物化；`src/assets/fonts/Yozai-Medium.ttf` 入仓。依赖规则、请求生命周期与扩展方式见 [docs/architecture.md](docs/architecture.md)。

> **S2 过渡约束（2026-12-31 起）**：旧主题目录是只减不增的存量——`modules/`、`shared/`、`crosscutting/`、`host/` 禁止引用旧主题（唯一例外：`LEGACY_MODULE_PAGE_ALLOWLIST` 中剩余的 3 个过渡模块 `application/pages`，重写完成一页即移除对应条目）；`pages/` 的旧主题引用只允许 `tests/unit/architecture.test.ts` 的 `LEGACY_PAGE_ALLOWLIST` 条目（当前 `tools.astro` 仅配置开关 import，以及两个静态端点）；`@iconify/svelte` 别名与 `shared/ui/atoms/Icon.astro` 统一到唯一实现 `src/shared/ui/atoms/Icon.svelte`，旧 `components/atoms/display/Icon.svelte` 仅为包装。PR-F1/F2a 起共享壳层与布局位于 `src/shared/ui/`（`layouts/AppLayout.astro`、`organisms/{TopAppBar,Footer,SiteNavigationDrawer,SideBar,BannerStage,CategoryBar,DisplaySettings,FloatingControls,Search,ContextMenu,Snackbar,RouteProgress,LightDarkSwitch}.astro/svelte`、`atoms/{FooterBar,ConfigCarrier,ImageFallback,UmamiRuntime}.astro` 等），旧 `src/layouts/{Layout,MainGridLayout}.astro` 与旧壳层组件已删除；页面通过 `AppLayout.astro` 渲染。

> **S2 PR-G1（2026-12-31）**：目录目标与 DDD 依赖倒置规则已固化。出站端口仅在模块存在外部能力/可替换数据边界时定义在 `domain/ports.ts`；`application` 通过工厂构造参数接收端口，`infrastructure` 用共享 `HttpClient`（ky）实现；有 `infrastructure/` 的模块必须同时有 `domain/ports.ts` 与 `index.ts` 装配工厂，`host` 组合根（`host/runtime.ts`、`host/services.ts`）只经模块公开工厂装配，页面从 `Astro.locals.services` 取服务。`application` 不依赖 infrastructure/HTTP，纯静态内容与 `/healthz` 不造空端口；服务端 DI 不用 Svelte `setContext`/`getContext`（那是组件树内的客户端上下文），请求级数据显式传入，不能放进进程级可变单例。规则由 `tests/unit/architecture.test.ts` 的目录清单、端口/工厂要求及依赖方向静态检查锁定；见 `docs/architecture.md` §2–§4、`src/modules/README.md` 与 `AGENTS.md`。

## 文档

- 仓内：[docs/architecture.md](docs/architecture.md)、[docs/development.md](docs/development.md)、[docs/legacy-routes.md](docs/legacy-routes.md)、[DESIGN.md](DESIGN.md)、[AGENTS.md](AGENTS.md)
- 工作区基线（上级目录）：`Himi产品需求分析.md`（v2.0）、`Himi基础设施交接.md`、`Himi接口契约.md`（v0.2）、`基础设施搭建范式.md`

## 许可

[MIT](LICENSE) © 2026 Himi233

> 注：`restore-theme` 过渡态恢复了来自 `himi-web`（LyraVoid/Shirone，MIT）的旧主题源码，其上游版权与第三方声明需随重写/开源前补齐（见 `../himi-web/LICENSE`、`NOTICE.md`、`THIRD_PARTY_NOTICES.md`）。
