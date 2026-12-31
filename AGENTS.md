# AGENTS.md

本文件约束在 `himi` 仓库内的开发与维护行为。更细的说明见 `docs/architecture.md` 与 `docs/development.md`。

## 事实基线

- 需求基线：`../Himi产品需求分析.md`（v2.0，待评审）；运行与部署：`../Himi基础设施交接.md`；接口约定：`../Himi接口契约.md`（v0.2 骨架，契约先行）。
- 内容基线：`himi-content` 是唯一内容源，经 `scripts/content/sync.mjs` 物化；映射、白名单与校验规则见 `docs/architecture.md` §5.1。
- 本仓是独立新前端（无上游模板）。旧站外观仍为过渡态：S2 PR-D 起 `src/pages/{index,archive,tools,about}.astro` 是路由薄壳，渲染 `modules/<name>/application/pages/*.astro`（`/tools/` 为工具页唯一主入口；`/projects/` 与 `/skills/` 无路由→404，不设重定向）；旧主题目录为只减不增存量，逐页重写后删除。PR-F1 把顶栏、页脚与移动抽屉重写为 `src/shared/ui/` 共享组件；PR-F2a 把应用布局（`src/shared/ui/layouts/AppLayout.astro`）与内容壳层（侧栏/音乐栏/搜索/显示设置/右键菜单/横幅/分类栏/浮动控件及客户端脚本）重写为 `src/shared/ui/` 新分层实现，旧 `src/layouts/{Layout,MainGridLayout}.astro` 与旧壳层组件已删除。PR-G2 已把关于页重写为新分层：`modules/about/application/pages/AboutPage.astro` + `SkillSection.svelte`，`domain/model.ts` 定义 `AboutContent`、`domain/ports.ts` 定义 `AboutGateway`，由 `infrastructure/about-gateway.ts` 读取 `crosscutting/content`，旧 `components/content/Markdown.astro`、`components/molecules/SkillCard.svelte`、`components/organisms/SkillSection.svelte` 与旧 `aboutConfig` 已删除；该页不再引用旧主题。其余 `/`、`/archive/`、`/tools/` 内容区仍为过渡。`system` 提供 `/healthz`。PR-G1 固化目标顶层目录与 DDD 依赖倒置/组合根规则（见下）。

## 不可违反的架构约束（PRD ARCH）

- **全站 SSR**：`output: "server"` + `@astrojs/node` standalone；所有页面请求时由 Node 渲染，不使用构建期页面预渲染。构建产物为 `dist/client/` 与 `dist/server/`。
- **Node BFF**：浏览器只与本站同源交互；登录态读写经 Node 转发并由 Node 透传 `Set-Cookie`。只有基础设施层（`shared/infrastructure`、`modules/*/infrastructure`）可以发起外部 HTTP 请求。
- **请求库与端口（PR-G1）**：出站 HTTP 统一经 `HttpClient`（`shared/infrastructure/http/client.ts`，内部使用 **ky**）；只有该目录可以 `import "ky"`。只有需要外部能力或可替换数据边界时，模块才在 `domain/ports.ts` 定义端口接口（例如 `AuthGateway`、`ArticleCatalog`）；`application` 的工厂以构造参数接收端口并返回用例服务，`infrastructure` 用共享 `HttpClient` 实现端口并做 DTO/领域模型/错误映射；存在 `infrastructure/` 的模块必须同时有 `domain/ports.ts` 与公开装配出口 `index.ts`（工厂实例化端口实现并注入 application），`host` 只经模块 `index.ts` 工厂装配，页面只使用 `Astro.locals.services`。`application` 不得依赖任何 infrastructure、`ky` 或直接 `fetch`；纯静态内容（`crosscutting/content`）或 `/healthz` 等纯规则模块不造空端口。服务端 DI 不使用 Svelte `setContext`/`getContext`；请求级数据显式传入，不能放进进程级可变单例。
- **内容同步**：`himi-content` → 本仓只经 `scripts/content/sync.mjs`（`pnpm.cmd content:sync`）；不手改 `src/generated/content/**`、`public/assets/**`、`public/content/**`。配置只接受白名单 `site/profile/projects/skills/music.yaml` 与 `footer.html`；新增或变更映射、白名单、校验规则时须同步校验、测试与文档。公共仓 CI 使用 `tests/fixtures/content` 夹具；真实内容由 `himi-content` 调用本仓可复用 `.github/workflows/content-validate.yml` 校验，发布构建使用真实内容。
- **静态图片（H2）**：本地图片只经 `scripts/images/build-static-images.mjs`（`pnpm.cmd images:build`，`dev`/`check`/`test`/`build` 前自动执行）由 sharp 预生成多宽度 WebP/AVIF 到 `public/media/images/**` 与 `src/generated/images/manifest.ts`（均 gitignored，不手改）；页面只经 `src/shared/ui/media/static-images.ts` 读取候选（旧 `src/shared/utils/static-images.ts` 仅为兼容 shim），不再使用 `getImage`/`/_image`。新增图片源/档位须同步脚本 `sourceProfiles`、页面 `widths`、测试与文档。
- **静态端点**：`shell-styles/[sheet].css.ts`、`widget-data/[name].json.ts`、`robots.txt.ts` 为构建期 `prerender = true` 的静态文件；不要将 `prerender` 用于 SSR 页面。新增运行期 `.xml`/`.json`/`.txt` 路由时须同步 `../himi-deploy` 的 Nginx 模板静态后缀例外。
- **构建期源码边界（S2 PR-A）**：`build/integration`（旧主题 Astro 集成）与 `build/plugins`（remark/rehype 插件）只服务配置与 Markdown 编译，不得被浏览器端或 SSR 运行时引用；`src/` 仅 `shared/utils/{acfun,bilibili,youtube}.ts` 与 `shared/utils/markdown-assets.ts` 四个 adapter 可越界，由 `tests/unit/architecture.test.ts` 的 shrink-only 清单锁定（越界只减不增，新增须改清单并在 PR 说明理由）。
- **主题同步（过渡期）**：`scripts/theme/sync.mjs`（`pnpm.cmd theme:sync`）物化 `src/content`、`src/data`、`src/crosscutting/site/generated-user-config.ts`、`src/assets/images`、`src/crosscutting/config/legacy/FooterConfig.html`；不手改这些物化产物；`src/assets/fonts/` 入仓。站点与主题运行时已在 PR-E2 统一到新分层：`src/crosscutting/site/`（types、constants、icon、config-overlay、site-config、expressive-code-config、fonts、font-options、font-types、shell-config 与生成的 user config）和 `src/crosscutting/theme/`（mc-types、mc-utils、preferences-storage、theme-utils、setting-utils、default-scheme-style）；`src/shared/constants/` 与 `src/user/` 已删除，`@constants/` 别名已移除；旧路径仅保留兼容 shim（`src/shared/types/{config,textureConfig}.ts`、`src/shared/utils/{config-overlay,static-images}.ts`、`src/crosscutting/config/legacy/{siteConfig,expressiveCodeConfig}.ts`，均以相对 `.ts` 路径导入以支持 Node 直接加载）。PR-F2a 后旧主题源码剩余 `src/components/` 的内容组件、`src/shared/utils` 中未迁旧工具、`src/crosscutting/config/legacy/`、`build/{integration,plugins}` 等；`src/layouts/` 已删除。壳层脚本在 `src/shared/ui/scripts/`、图片辅助在 `src/shared/ui/media/`、样式在 `src/shared/ui/layouts/styles/{app,textures}.css`；旧主题样式与设计令牌仍在 `src/styles/theme/**`（`main.css`、`font-faces.css`、`markdown/**`、`breakpoints.styl`、`tokens.css`），`src/styles/global.css` 是新分层入口；新增样式不得写入 `theme/` 或旧主题目录。
- **三层校验**：浏览器端（即时反馈）→ Node 服务端（守卫、表单/查询校验、会话校验）→ `himi-api`（权威层）。前端校验不替代后端校验；后端始终重验角色、归属、状态与唯一性。
- **分层与依赖方向**（ARCH-06，PR-G1）：`src/pages` 薄壳 → `modules/<name>/application` → `modules/<name>/domain` + `shared/contracts` + `crosscutting`（仅编排需要的共享能力，如 i18n）；模块 `infrastructure` → 本模块 `domain` + `shared/infrastructure` + `crosscutting`，且只在自身 infrastructure 与本模块 `index.ts` 内可见；跨模块只能经 `shared/contracts` 或模块公开出口 `index.ts`；禁止反向依赖与跨模块内部深导入；`host` 组合根通过 `host/runtime.ts` 的 `RuntimeDependencies` 只调用各模块 `index.ts` 装配工厂并组装 `Services`。模块组件不得直连 HTTP 或读取服务端状态。
- **顶层目录（PR-G1）**：`src/` 目标顶层只允许 `assets/`、`crosscutting/`、`generated/`、`host/`、`modules/`、`pages/`、`shared/`、`styles/`，根文件只允许 `env.d.ts`、`middleware.ts`。`generated/` 是机器生成区（`generated/content`、`generated/images`，gitignored、不手改）；`styles/` 是全局样式入口（`global.css` + 令牌，`styles/theme/**` 为随旧主题删除的过渡）；`assets/fonts/` 入仓长期保留，`assets/images/` 为 `theme:sync` 过渡产物。顶层过渡存量仅 `components/`、`content/`、`data/`，旧根文件仅 `content.config.ts`、`env-legacy.d.ts`、`global.d.ts`，只减不增；新增顶层目录/文件必须先更新架构说明与目标清单，每页重写完成即同步删除对应 `LEGACY_*` 条目，不改目标清单放行新代码。
- **i18n**：首版目标为 `zh-CN` 与 `en`；界面文案走 key 与字典，新增/修改 key 必须同步 `src/crosscutting/i18n/dictionaries/zh-CN.ts` 与 `en.ts`（类型检查与测试约束两份字典覆盖同一组 key）。新分层用 `translate(locale, key)` / `translator(locale)`；旧主题兼容入口 `i18n(key)` 共用同一套字典，语言取站点配置（当前按 `zh_CN` 渲染）。PR-F1 起共享壳层（`TopAppBar`/`Footer`/`SiteNavigationDrawer`）按 `Astro.locals.locale` 渲染中/英文；旧主题内容区仍取站点配置 `zh_CN`，全站运行时 en 待逐页重写完成。
- **共享壳层（S2 PR-F1/F2a）**：`src/shared/ui/{organisms/TopAppBar.astro,organisms/Footer.astro,organisms/SiteNavigationDrawer.svelte,atoms/FooterBar.astro}` 与 `src/shared/ui/layouts/AppLayout.astro` 为外壳/应用布局唯一实现；F2a 另接管 `organisms/{SideBar,BannerStage,CategoryBar,ContextMenu,DisplaySettings,FloatingControls,LightDarkSwitch,RouteProgress,Search,Snackbar}`、`organisms/music/**`、`organisms/sidebar/**`、`organisms/overlay/**`、`atoms/{ConfigCarrier,ImageFallback,UmamiRuntime}.astro` 与 `scripts/**`；`shell-layout.ts`/`shell-styles.ts` 与 `crosscutting/site/shell-config.ts` 负责壳层样式表与渲染配置。导航来自 `crosscutting/site/navigation.ts` 与 `route-key.ts`（首页、文章、工具、关于四个主路由；`/tools/` 为唯一工具入口）。新壳层不得引用旧主题组件；旧 `src/layouts/{Layout,MainGridLayout}.astro` 已删除。
- **设计**：颜色、圆角、字体使用 `src/styles/global.css` 中的语义令牌（`bg-canvas`、`text-ink`、`bg-primary` 等），不写死颜色；不改系统字体栈；支持 `prefers-reduced-motion`；保持键盘可达与语义化 HTML。改令牌时同步 `DESIGN.md`。
- **运行与安全**：生产仅监听 `127.0.0.1`；不记录/输出 Cookie、令牌、密码与请求体原文；错误页不输出堆栈、内部地址与配置；`.env` 不入库，不把密钥写进仓库或日志。
- **CI 只校验不部署**：`install --frozen-lockfile` → `check` → `test` → `build`；发布是手工步骤。不新增部署 workflow。

## 命令（Windows PowerShell 下用 `pnpm.cmd`）

```powershell
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
pnpm.cmd install
pnpm.cmd dev        # http://127.0.0.1:4321
pnpm.cmd check      # astro check + biome check
pnpm.cmd test       # Vitest
pnpm.cmd build
pnpm.cmd start
pnpm.cmd content:sync      # himi-content → src/generated/content + public（dev/check/test/build/start 前自动执行）
pnpm.cmd content:validate  # 只校验内容源，不写盘
pnpm.cmd content:check     # 比对物化产物与内容源，不写盘
pnpm.cmd theme:sync        # 过渡期：旧主题物化与站点覆盖合并（dev/check/test/build 前自动执行）
pnpm.cmd images:build      # H2 静态图片：sharp 预生成 public/media/images/** 与 src/generated/images/manifest.ts（dev/check/test/build 前自动执行）
pnpm.cmd fonts:check       # 字体 woff2 与预算检查（build 末尾自动执行）
```

## 文档与变更纪律

- **旧主题过渡棘轮**：旧主题目录（见 `tests/unit/architecture.test.ts` 的 `LEGACY_DIRECTORIES`）只减不增；`modules/`、`shared/`、`crosscutting/`、`host/` 不得引用旧主题（唯一例外：`LEGACY_MODULE_PAGE_ALLOWLIST` 中剩余的 3 个过渡模块 `application/pages`），`pages/` 只允许 `LEGACY_PAGE_ALLOWLIST` 中的条目，每迁完一个就从清单删除（测试会强制清单与现状一致）。`src/shared/ui/` 的共享壳层不属于旧主题存量，不得添加旧主题 import。唯一 Icon 实现在 `src/shared/ui/atoms/Icon.svelte`（`@iconify/svelte` 别名与 `shared/ui/atoms/Icon.astro` 都指向它）；`src/components/atoms/display/Icon.svelte` 仅为旧组件过渡包装，PR6 删除。
- 改接口先改《Himi接口契约.md》，再同步 `src/shared/contracts`、模块 adapter 与 `himi-api`，并构建验证。
- 改架构/目录/配置/流程时同步 `docs/architecture.md`、`docs/development.md` 与 README，避免文档与代码漂移。
- 改内容同步映射、配置白名单或校验规则时，同步 `docs/architecture.md` §5.1、`README.md`、`docs/development.md` 以及 `../himi-content` 的 README / config README。
- 不删/弱化已有测试；新增纯逻辑应有 Vitest 测试。不手改 `dist/`、`.astro/` 生成物；不提交 `.env`、日志与临时产物。
- 不直接运行可能改动线上服务器的命令；部署按 `../himi-deploy` 文档单独执行。
