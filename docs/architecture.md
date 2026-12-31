# himi 架构说明（ADR）

> 状态：基础设施第 2/3/3B/4 部分已上线；S2 重写进行中——PR-A（构建期源码外移）、PR-B（样式与令牌归位）、PR-C（核心目录归位）、PR-D（页面薄壳）、PR-E1（i18n 统一）、PR-E2（站点/主题运行时迁入 `crosscutting/site`、`crosscutting/theme`）、PR-F1（顶栏/页脚/移动抽屉重写为 `shared/ui` 共享壳层）、PR-F2a（应用布局与内容壳层重写为 `shared/ui` 共享实现，删除旧布局与旧壳层组件）、PR-G1（目标顶层目录、依赖倒置与组合根装配规则固化）、PR-G2（关于页重写为新分层，脱离旧主题）已落地。其余页面内容区外观仍由旧 `himi-web` 主题以过渡态渲染（组合在 `modules/<name>/application/pages/`），旧主题代码在 S2 逐页重写完成后删除。需求依据：`../Himi产品需求分析.md` v2.0（ARCH-01～10）、`../Himi基础设施交接.md`、`../Himi接口契约.md` v0.2。本文记录当前已落地的结构与明确的待办边界。

## 1. 目标与形态

- 独立新前端仓（无上游模板），全站 **SSR**：`output: "server"` + `@astrojs/node` standalone；所有页面在请求时由 Node 渲染，不使用构建期页面预渲染（仅静态端点与 `robots.txt` 显式 `prerender = true`，`sitemap` 由构建期生成）。
- 构建产物：`dist/client/`（CSS/JS/静态资源）与 `dist/server/`（Node 入口 `entry.mjs`）。
- **Node BFF**：浏览器只与本站同源交互；登录态读写由 Node 页面动作/路由处理器接收、校验并转发到 `himi-api`（WireGuard 内网 `10.8.0.1 → 10.8.0.2:8080`），`Set-Cookie` 由 `himi-api` 下发并经 Node 透传；OpenResty `/api/` 直连保留给契约明确允许的公开只读接口/健康探测。
- 目标部署拓扑（第 4 部分执行）：OpenResty（HTTPS、页面 `location /` 反代 `127.0.0.1:4321`、静态前缀直出 `client`、`/api/` 代理）→ Node 26 只监听回环 → `himi-api`。
- **过渡态（restore-theme，2026-12-31）**：为最大程度还原旧站外观，从旧 `himi-web`（MIT）恢复了主题源码并接入页面（音乐栏、Swup、主题切换；见 §2）；`src/pages/{index,archive,tools,about}.astro` 为薄壳，渲染 `modules/<name>/application/pages/*.astro`，其中 `/`、`/archive/`、`/tools/` 在 PR-D 过渡期仍由旧主题内容组件渲染，PR-G2 已将 `/about/` 重写为新分层（`AboutPage.astro`，`domain/model.ts` 定义 `AboutContent`、`domain/ports.ts` 定义 `AboutGateway`、adapter 读取内容），`/projects/` 与 `/skills/` 返回 404（不设重定向）。旧主题文件为只减不增存量（`LEGACY_DIRECTORIES`、`LEGACY_PAGE_ALLOWLIST`、`LEGACY_MODULE_PAGE_ALLOWLIST`），S2 逐页重写后移除条目并最终删除旧主题代码；PR-E1 已把旧端与新层 i18n 统一到 `crosscutting/i18n/`；PR-E2 已将站点与主题运行时（配置、类型、常量、图标、主题算法与偏好存储）统一到 `crosscutting/site` 与 `crosscutting/theme`，旧路径只保留兼容 shim；PR-F1 已把顶栏、页脚与移动抽屉重写为 `shared/ui` 共享组件，PR-F2a 已将应用布局与内容壳层（侧栏、音乐栏、搜索、显示设置、右键菜单、横幅、分类栏、浮动控件及客户端脚本）一并重写为 `shared/ui` 实现并删除旧 `src/layouts/{Layout,MainGridLayout}.astro`；共享壳层按 `Astro.locals.locale` 渲染中/英文，其余旧主题内容区仍按站点配置 `zh_CN` 渲染，运行时 `en` 全站切换待其余页面重写完成。PR-G1 把目标顶层目录与依赖倒置/组合根规则写成架构测试（见 §2、§3）；PR-G2 把关于页的旧内容组件（Markdown、SkillCard、SkillSection）移除，并以 `about` 端口隔离内容读取。

## 2. 目录与职责

> **顶层基线（PR-G1）**：`src/` 顶层目录目标是 `assets/`、`crosscutting/`、`generated/`、`host/`、`modules/`、`pages/`、`shared/`、`styles/`，根文件只保留 Astro 约定的 `env.d.ts` 与 `middleware.ts`。`generated/` 是机器生成区（内容同步与图片清单，gitignored、不手改）；`styles/` 是新分层的全局样式入口（`global.css` + 令牌，`styles/theme/**` 只是随旧主题删除的过渡子目录）；`assets/` 长期保留入仓字体 `assets/fonts/`，`assets/images/` 是 `theme:sync` 产物。过渡存量顶层目录仅 `components/`、`content/`、`data/`，过渡根文件仅 `content.config.ts`、`env-legacy.d.ts`、`global.d.ts`，均为只减不增；迁移一个页面就从 `LEGACY_*` 清单删除对应条目，不改目标清单来放行新代码。`tests/unit/architecture.test.ts` 的 `TARGET_SRC_DIRECTORIES`/`LEGACY_SRC_DIRECTORIES` 与根文件清单锁定当前并集。

```text
src/
  pages/                    Astro 路由薄壳（解析路由与配置开关守卫，渲染模块 application/pages/*.astro）
  middleware.ts             请求入口横切：requestId、服务装配、语言解析、守卫匹配、安全响应头
  host/                     组合根 ServiceRegister：配置读取与运行时服务装配（config/logger/http）；runtime.ts 定义传给模块工厂的 RuntimeDependencies
  modules/<name>/           按业务模块垂直划分（home、articles、tools、about、system；新分层）
    application/            service（用例编排/数据装配）、pages（页面组合；PR-G2 后 about 页已由新分层渲染，其余 3 个过渡页仍渲染旧主题，重写后接管）、components（Svelte 岛）
    domain/                 类型、纯校验规则、状态机/业务规则；需要外部或可替换边界时，在 ports.ts 定义端口接口
    infrastructure/        端口实现、adapter（调用 himi-api / 外部资源）、DTO ↔ 领域映射；仅在模块存在外部能力时需要
    index.ts               模块公开入口与装配工厂；拥有 infrastructure 时必须提供，host 只从这里装配
  shared/
    ui/                     跨模块通用 UI/共享壳层（layouts: BaseLayout/SiteLayout/AppLayout；atoms/{Icon,FooterBar,ConfigCarrier,ImageFallback,UmamiRuntime}；molecules/ThemeToggle；organisms/{TopAppBar,Footer,SiteNavigationDrawer,SideBar,BannerStage,CategoryBar,ContextMenu,DisplaySettings,FloatingControls,LightDarkSwitch,RouteProgress,Search,Snackbar}；music/、sidebar/、overlay/、scripts/、media/static-images.ts、layouts/styles/{app,textures}.css）
    infrastructure/         共享基础设施（http/client.ts 统一 HTTP 客户端）
    contracts/              共享契约（跨上下文接口签名与类型、ProblemDetails、泛型分页、已确认 API 路径；规则见该目录 README）
  crosscutting/             横切能力：config、i18n、logger、error、guards、http 基础头
  crosscutting/i18n/        统一 i18n（PR-E1）：index.ts（translate/translator）+ dictionaries/zh-CN.ts、en.ts；旧主题兼容 i18n()/active-locale/i18nKey/locales 同在此目录，@i18n/* 指向这里
  crosscutting/site/        站点与主题运行时（PR-E2/F2a）：types.ts、constants.ts、icon.ts、config-overlay.ts、site-config.ts、expressive-code-config.ts、fonts.ts、font-options.ts、font-types.ts、shell-config.ts、generated-user-config.ts（物化，gitignored）
  crosscutting/theme/       主题运行时（PR-E2）：mc-types.ts、mc-utils.ts、preferences-storage.ts、theme-utils.ts、setting-utils.ts、default-scheme-style.ts
  styles/global.css          新分层入口链（Tailwind 4 + 新层语义令牌）
  styles/theme/              过渡期旧主题样式与令牌 tokens.css（由 shared/ui/layouts/styles/app.css 聚合引用；S2 重写后随旧主题删除）
  crosscutting/content/     内容读取层：生成 JSON 的类型化入口（index.ts）、资源 URL 解析（assets.ts）、类型（types.ts）、服务端 Markdown 渲染（markdown.ts）
  generated/content/        物化产物（gitignored）：config/*.json、data/*.json、documents.json、manifest.json
  generated/images/         H2 静态图片清单（gitignored）：manifest.ts，由 scripts/images/build-static-images.mjs 生成
scripts/content/            构建期内容同步：pipeline.mjs（校验与产物构建）、sync.mjs（CLI）
scripts/theme/              过渡期旧主题同步：sync.mjs（物化 src/content、src/data、src/crosscutting/site/generated-user-config.ts、src/assets/images、FooterConfig.html）
scripts/images/             H2 静态图片构建：build-static-images.mjs（sharp 预生成 public/media/images/** 的 WebP/AVIF 与 manifest.ts）
scripts/fonts/             字体检查：check-fonts.mjs（扫描 dist 的 html/css/js 中 url(字体) 引用并校验 woff2 与预算；纯 SSR 下字体在 server chunk 的内联 CSS 中）、asset-path.mjs
build/                      构建期源码（不进浏览器/服务端运行时）：
  integration/              旧主题 Astro 集成（astro.config.mjs 引入 build/integration/index.ts）
  plugins/                  remark/rehype 插件（仅 src/shared/utils 中 4 个已知 adapter 可引用）
tests/unit/                 Vitest（config、i18n、guards、http client、架构边界）
  fixtures/content/         CI/单测最小内容夹具（不是真实内容）
docs/                       ADR 与开发指南
```

> restore-theme 过渡期新增/恢复的目录：`src/components/`（旧 `himi-web` 内容组件，MIT 上游；S2 逐页重写后删除）以及旧样式文件、`src/content.config.ts`、`src/env-legacy.d.ts`、`src/global.d.ts`、`public/favicon/`、`public/site.webmanifest`；PR-C 已将 `utils/`、`types/`、`constants/` 迁入 `src/shared/`，`config/` 迁入 `src/crosscutting/config/legacy/`，`integration/`、`plugins/` 迁入 `build/`；PR-E2 进一步把站点与主题运行时统一到 `src/crosscutting/site/` 与 `src/crosscutting/theme/`，删除 `src/shared/constants/`、`src/user/` 与 `@constants/` 别名，旧路径只保留兼容 shim（`src/shared/types/{config,textureConfig}.ts`、`src/shared/utils/{config-overlay,static-images}.ts`、`src/crosscutting/config/legacy/{siteConfig,expressiveCodeConfig}.ts`，均用相对 `.ts` 导入以支持 Node 直接加载）；PR-F2a 已删除 `src/layouts/{Layout,MainGridLayout}.astro`，并将壳层组件、脚本迁入 `src/shared/ui/`（`layouts/AppLayout.astro`、`organisms/{SideBar,BannerStage,CategoryBar,ContextMenu,DisplaySettings,FloatingControls,LightDarkSwitch,RouteProgress,Search,Snackbar}.astro/svelte`、`organisms/music/**`、`organisms/sidebar/**`、`organisms/overlay/**`、`scripts/**`）。剩余 `src/components`、旧 `src/shared/{utils,types}` 未迁文件、`src/crosscutting/config/legacy`、`build/` 等仍在 `LEGACY_DIRECTORIES` 只减不增清单内，随 S2 重写逐步删除。i18n 已在 PR-E1 统一到 `src/crosscutting/i18n/`（旧主题兼容 `i18n()` 与新层 `translate()` 共用 `dictionaries/{zh-CN,en}.ts`，`src/crosscutting/i18n/legacy/` 与 `src/i18n/` 已删除并纳入架构测试），旧主题样式集中在 `src/styles/theme/`（`main.css`、`font-faces.css`、`markdown/**`、`breakpoints.styl` 等，由 `src/shared/ui/layouts/styles/app.css` 聚合引入），`src/shared/ui/layouts/styles/textures.css` 为新壳层纹理样式；旧主题设计令牌为 `src/styles/theme/tokens.css`（S2 PR-B 由原 `src/crosscutting/styles/tokens.styl` 编译迁入）；`src/crosscutting/site/generated-user-config.ts`、`src/content/`、`src/data/`、`src/assets/images/`、`src/crosscutting/config/legacy/FooterConfig.html` 为 `theme:sync` 物化产物（不手改）；字体 `src/assets/fonts/Yozai-Medium.ttf` 入仓。
> 构建期源码边界：`build/integration` 与 `build/plugins` 只服务 Astro 配置与 Markdown 编译，不得被浏览器端或 SSR 运行时引用；`src/` 只允许 4 个已知 adapter（`src/shared/utils/acfun.ts`、`src/shared/utils/bilibili.ts`、`src/shared/utils/youtube.ts`、`src/shared/utils/markdown-assets.ts`）越过该边界，由 `tests/unit/architecture.test.ts` 的 shrink-only 清单锁定，新增越界须先改清单并在评审中说明理由。
> PR-F1/F2a 共享壳层：`src/shared/ui/layouts/AppLayout.astro` 为唯一应用布局（HTML 壳层、样式入口、客户端脚本装配）；`src/shared/ui/organisms/{TopAppBar,Footer,SiteNavigationDrawer,SideBar,BannerStage,CategoryBar,ContextMenu,DisplaySettings,FloatingControls,LightDarkSwitch,RouteProgress,Search,Snackbar}`、`atoms/{FooterBar,ConfigCarrier,ImageFallback,UmamiRuntime}.astro/svelte`、`organisms/{music,sidebar,overlay}/**`、`scripts/**` 与 `media/static-images.ts` 为共享实现；导航来自 `crosscutting/site/{navigation,route-key,url}.ts`；旧顶栏/页脚/移动抽屉/侧栏/音乐栏/布局等壳层原实现已删除。旧 `src/components/` 中未被壳层接管的内容组件仍供模块页面过渡渲染。

## 3. 依赖规则（ARCH-06）

```text
pages → modules/<name>/application → modules/<name>/domain
                                   → shared/contracts
                                   → crosscutting（仅编排需要的 i18n 等共享能力）

modules/<name>/infrastructure → modules/<name>/domain + shared/infrastructure + crosscutting
modules/<name>/index.ts（公开装配出口；存在 infrastructure 时必需）
host → RuntimeDependencies + 各模块 index.ts 装配出口 + shared/infrastructure/http（构建共享 HttpClient）
```

- 只有基础设施层可以发起外部 HTTP 请求（`shared/infrastructure/http` 或模块 `infrastructure`）。
- **端口与适配器（PR-G1）**：仅当模块需要外部能力或可替换数据边界时定义端口——`domain/ports.ts` 用领域语言声明能力（例如 `AuthGateway`、`ArticleCatalog`），`application` 的工厂以构造参数接收端口并在用例中使用（`create<Name>Service({ port, ... })`），`modules/<name>/infrastructure` 用共享 `HttpClient`（内部为 ky）实现端口并负责 DTO ↔ 领域模型与错误映射；纯静态内容读取或 `/healthz` 这类纯规则模块不造空端口。模块拥有 `infrastructure/` 时必须同时提供 `domain/ports.ts` 与 `index.ts` 装配工厂；`host` 组合根只调用工厂，把 adapter/端口实现注入 application，并在 `Services` 上暴露模块服务给 `pages`（页面不自行 `new` adapter）。`application` 不得依赖任何 `modules/*/infrastructure`、`shared/infrastructure`、`ky` 或直接 `fetch`；无构造注入的模块也可以导出无依赖工厂，但不强制引入端口。
- **请求级注入**：模块服务和 adapter 按请求创建，Cookie、`requestId`、locale 等请求数据作为工厂或用例的显式参数传递，不能放进进程级可变单例。服务端依赖注入不使用 Svelte 的 `setContext`/`getContext`：那是组件树内的客户端上下文，不跨 Astro 页面、SSR 请求或领域层；它最多在确有父子 Svelte 组件共享能力时用于纯 UI 能力（如提示/浮层端口）的实现细节，不是本项目的服务容器。
- 模块组件不得直连 HTTP 或读取服务端状态；浏览器交互经页面动作/路由处理器调用应用服务。
- 跨模块只能经 `shared/contracts` 或模块公开出口（`modules/<name>/index.ts`）；禁止反向依赖与跨模块内部深导入。`pages` 只可调用 `modules/<name>/application/...` 或模块公开出口；`modules/<name>/infrastructure` 仅限本模块 infrastructure 与本模块 `index.ts` 引用，其他模块和 `host` 都不得直接深导入，统一通过模块 `index.ts` 工厂装配。
- **类型落位**（与 `src/shared/contracts/README.md` 一致）：

  | 类型类别 | 落位 |
  | --- | --- |
  | 跨上下文共享接口签名、请求/响应 DTO、共享枚举/ID/错误码 | `src/shared/contracts/<context>.ts`（接口与类型同处，经 `index.ts` 导出） |
  | 模块自己的实体、值对象、出站端口接口及其参数/返回的领域类型 | `modules/<name>/domain/`（默认不对外） |
  | 与 `himi-api` 对应的 wire DTO | `modules/<name>/infrastructure/`（多模块共用的响应才提升到 contracts）；adapter 做 DTO ↔ domain 映射，页面只接触 domain/契约类型 |
  | 页面数据、ViewModel、用例编排内部类型 | `modules/<name>/application/`（不进 contracts） |

  `contracts` 只含编译期类型与常量字面量，不依赖 `host`/`modules`/`infrastructure`/`crosscutting`（文件自包含）；运行时参数校验由 `domain`/`application` 纯函数承担。跨上下文共享的查询/服务接口在契约中定义签名，由对应模块的 `infrastructure` 实现、由 `host` 装配。
- 静态检查由 `tests/unit/architecture.test.ts` 断言：domain 不引 application/infrastructure/host/shared-ui/HTTP，application 不引模块或共享 infrastructure、`ky` 或调用 `fetch`；有 `infrastructure/` 的模块必须存在 `domain/ports.ts` 与 `index.ts`；模块基础设施仅在自身 infrastructure 与自己的 `index.ts` 可见（`host` 不再可直接引用）；`shared/ui` 不引基础设施/host/modules、`ky` 只在共享 HTTP 客户端、**contracts 自包含**、**跨模块只能经 contracts 或模块公开出口**；顶层 `src/` 目录/根文件受 `TARGET_SRC_DIRECTORIES`/`TARGET_SRC_ROOT_FILES` 与只减不增的 legacy 清单约束。类型层契约由 `tests/unit/contracts.test.ts` 覆盖（`Pagination<T>` 泛型等）。

## 4. 一次请求的生命周期

1. 浏览器 → OpenResty（HTTPS，目标端口 443）。
2. 页面请求（`location /`）→ 反代 `http://127.0.0.1:4321`（Node 26；静态资源由 OpenResty 从 `current/client` 直出）。
3. `middleware.ts`：
   - 生成 `requestId`（UUID），放入 `locals.requestId` 并附加响应头 `X-Request-Id`；
   - `createServices(process.env)` 装配 `config`/`logger`/`http` 到 `locals.services`（对应 `host/runtime.ts` 的 `RuntimeDependencies`）；模块服务落位后由 `host/services.ts` 在组合根调用各模块 `index.ts` 的工厂创建，并作为 `Services` 的属性提供给路由/页面；
   - 从 `Accept-Language` 解析 `locale`（`zh-CN`/`en`，缺省 `zh-CN`）放入 `locals.locale`；
   - 路由守卫匹配（`ROUTE_GUARDS` 当前为空；骨架期所有请求放行，命中规则时 302 到 `loginPath?next=...`）；
   - `next()` 后统一附加安全响应头（`X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`、`Permissions-Policy`）。
4. Astro 路由渲染：`src/pages/{index,archive,tools,about}.astro` 为薄壳——解析路由、读取站点配置开关后渲染 `modules/<name>/application/pages/*.astro`；这些页面的布局为 `src/shared/ui/layouts/AppLayout.astro`，PR-D 过渡期内容区（`/` → HomePage、`/archive/` → ArticlesPage、`/tools/` → ToolsPage（旧主题 ProjectSection））仍由恢复的旧主题内容组件渲染，`/about/` → AboutPage 已在 PR-G2 改为新分层（`about` 端口/adapter 读取 `crosscutting/content`，旧主题 Markdown/SkillCard/SkillSection 已删除）；PR-F1/F2a 起应用布局、顶栏/页脚/移动抽屉、侧栏、音乐栏、搜索、显示设置、右键菜单、横幅、分类栏与浮动控件等壳层由 `shared/ui/` 新分层实现（按 `Astro.locals.locale` 输出壳层中/英文），导航统一来自 `crosscutting/site/navigation.ts`。页面从旧主题重写完成即从 `LEGACY_MODULE_PAGE_ALLOWLIST` 移除；`src/pages/{index,archive,about}.astro` 已不直接引用旧主题。
5. 响应 HTML：公开内容页设置 `Cache-Control: no-cache`（`CACHE_CONTROL.publicPage`；是否启用公共缓存由第 4 部分定稿）；JSON 端点 `/healthz` 返回 `{"status":"ok","timestamp":...}`。
6. 未匹配路由 → `404.astro`（404 + `noindex` + no-store）；未捕获异常由 Astro 渲染 `500.astro`（固定 i18n 文案，不暴露堆栈/内部地址）。
7. 无短表重定向：`/tools/` 是工具页唯一主入口（200）；`/projects/`、`/skills/` 无路由，返回 404（用户 2026-12-31 选方案 1，已删除 `projects.astro`、`skills.astro`）；技能清单固定在 `/about/#skills` 锚点。

> 登录态页面（`/login`、`/register`、`/me`、`/admin` 等）在业务模块阶段实现；公开内容页（首页/文章/工具/关于）已在第 3B 部分落地。

## 5. 配置（运行时）与内容同步（构建期）

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | 生产环境强制 `127.0.0.1`，否则 `loadConfig` 抛 `CONFIG_INVALID` |
| `PORT` | `4321` | 1–65535 的整数 |
| `HIMI_API_BASE_URL` | `http://10.8.0.2:8080` | 仅接受 `http:`/`https:`；去掉末尾 `/` |
| `HIMI_API_MOCK` | `false` | `true` 时 HTTP 客户端不发网络请求，查找 `"METHOD /path"` 的 mock handler；无 handler 抛 `ApiError(kind=mock, status=503)` |
| `NODE_ENV` | `development` | `production` 时日志级别为 `info` |

配置在请求时通过 `loadConfig(process.env)` 读取（不是构建期静态注入），便于运行时覆盖；`.env.example` 为模板，`.env` 不入库。

### 5.1 内容同步与内容模型（第 3 部分，构建期）

- **单一源**：`himi-content` 是唯一内容源；本仓只通过 `scripts/content/sync.mjs`（内部 `pipeline.mjs`）在 `dev` / `build` / `check` / `test` 前物化；不手改 `src/generated/content/**`、`public/assets/**`、`public/content/**`。默认内容仓路径 `../himi-content`，可用 `CONTENT_DIR` 或 `--content-dir` 覆盖；`--validate` 只校验不写盘，`--check` 比对磁盘产物与内容源（不一致退出 1）。
- **配置（白名单）**：`config/site.yaml`、`profile.yaml`、`projects.yaml`、`skills.yaml`、`music.yaml`、`footer.html` → `src/generated/content/config/*.json`；取值经 `defaults + deepMerge（对象递归合并、数组整体替换）` 与严格校验（未知键、未知配置文件、类型、分类唯一、重名等直接失败）。旧 `himi-web` 的其他配置域（导航、评论、公告等）当前不支持，属于后续模块范围；新增须先改 `CONFIG_SOURCES`/校验/类型与本文。
- **数据**：`data/*.ts`（skills/projects/music/timeline/anime/compass/devices/friends/games）在同步时由 Node 26 原生类型剥离加载（不执行网络与第三方代码；旧 `@/types/*` 仅类型导入会被剥离），校验后序列化为 `src/generated/content/data/*.json`，并导出到 `crosscutting/content/index.ts`（`skillsData` 等）。
- **文档**：`content/**/*.md` → `documents.json`（键为相对 `content/` 的 POSIX 路径）；`content/spec/about.md` 为必需文档；`content/` 下非 Markdown 文件（如 `spec/about-illustration.webp`）→ `public/content/**`。
- **静态资源映射**：`assets/**` → `public/assets/**`（URL `/assets/...`）；`public/**` 原样 → `public/**`（URL `/...`）；`content/` 非 Markdown → `public/content/**`（URL `/content/...`）。`resolveContentAssetUrl` / `resolveDocumentAssetUrl` 负责 URL 解析，文档相对路径越出 `content/` 根时返回空字符串。
- **manifest**：`src/generated/content/manifest.json` 记录 `schemaVersion: 1`、源目录标识、`sourceDigest`（消费的源文件 + 相对路径的 SHA-256 摘要）、各类计数与文件清单；`sync.mjs` 依据上一份 manifest 清理已移除的旧 public 产物，并在覆盖非上次产物的既有文件前拒绝写入。
- **校验与测试**：`content:validate` 不写盘；单测覆盖配置/数据校验（未知键、未知配置、分类引用、重名、duration、缺 about.md）、确定性/摘要、public 映射清理、loader 导出与架构边界（除 `crosscutting/content/` 外禁止导入 `@/generated/content`）。`tests/fixtures/content/` 是 CI/单测最小夹具，不代表真实内容。
- **CI**：公共 `himi` 仓 CI 设置 `CONTENT_DIR=tests/fixtures/content`；真实内容由 `himi-content` 的 workflow 调用本仓可复用 `.github/workflows/content-validate.yml`（只运行 `pnpm content:validate`）；发布构建在可访问真实 `himi-content` 的环境中执行（见 `himi-deploy/docs/deployment.md`）。
- **Banner 图片**：`site.yaml` 的 `banner.images.{desktop,mobile}`（可选）在同步时做可选字符串校验并写入 `config/site.json`；页面用 `resolveContentAssetUrl` 转站点 URL（内容仓当前为 `assets/images/banner/desktop/1.webp` 与 `mobile/1.webp`）。
- **迁移边界**：第 3 部分迁移内容/配置/数据/资源；第 3B 部分曾按 `home` / `articles` / `tools` / `about` 模块实现四个公开内容页；restore-theme 恢复旧 `himi-web` 主题作为过渡外观，PR-D 起页面组合迁入各模块 `application/pages/` 并由旧主题渲染（见 §4），S2 逐页重写回新分层。PR-F1 起顶栏/页脚/移动抽屉由共享壳层接管；PR-F2a 起应用布局、侧栏、音乐栏、搜索、显示设置、右键菜单、横幅、分类栏与浮动控件也迁入共享壳层。PR-G2 已将关于页重写为新分层（`AboutPage.astro` + `SkillSection.svelte`，`AboutGateway` 端口由 adapter 读取 `crosscutting/content`，旧 Markdown/SkillCard/SkillSection 删除）；首页/文章/工具内容区、RSS/sitemap、分类/标签等仍属后续重写或业务阶段。`config/site.yaml` 中引用的 favicon 文件在内容仓 `public/` 缺失；restore-theme 已恢复旧主题 `public/favicon/`（过渡期）待 S2 统一处理。

### 5.2 静态图片与静态端点（H2，2026-12-31）

- **问题**：restore-theme 恢复的旧主题图片经 Astro `getImage()` 走 `/_image` 运行时优化端点，该端点在容器内自取 `/_astro` 源图并要求镜像携带 `client/`（图片热修 H 临时补 `COPY client ./client`）；页面每次请求都要生成/读取优化图，且构建期 `shell-styles`、`widget-data` 等仍是按请求生成的端点。
- **静态图片**：`scripts/images/build-static-images.mjs` 在 `dev` / `check` / `test` / `build` 前运行（`package.json` 链：content sync → theme sync → images:build → 主命令），用 sharp 把 `src/assets/images/**`（theme:sync 物化）预生成为多宽度 WebP/AVIF，写到 `public/media/images/**`（gitignored），URL 前缀 `/media/images/`；文件名 `<name>-<width>w.<sha256前8>.<format>` 带内容哈希，可长期缓存；同时写出 `src/generated/images/manifest.ts`（纯对象常量，不 import 其他模块，避免架构边界误判）。档位：Banner 桌面 `[1280,1600,1920]`、移动 `[640,828,1080]`（AVIF q55 + WebP q68）；头像 `[128,256,384,512]`（WebP q72）；音乐封面 `[64,128]`（WebP q68）；文章封面 `[320,480,640]`（AVIF+WebP）；`og-cover` 跳过。当前 7 个源图 → 24 个文件约 1.2 MB。
- **读取**：`src/shared/ui/media/static-images.ts`（PR-F2a 迁入共享 UI 层；旧 `src/shared/utils/static-images.ts` 仅兼容 shim）导出 `toStaticImageKey`、`buildStaticImageSet(entry, widths?)`、`getStaticImageSet(src, widths?)`；页面（`BannerStage`、`Profile`、`MusicSidebar`、`PostCard`）删除 `astro:assets` `getImage`，改查 manifest；未命中时回退原 URL 或 `resolveImageAsset`。因此运行时不调用 `/_image`，镜像无需为图片优化携带 `client/`（Dockerfile 仍保留 `COPY client ./client` 不影响）。
- **静态端点**：`src/pages/shell-styles/[sheet].css.ts`、`src/pages/widget-data/[name].json.ts`、`src/pages/robots.txt.ts` 顶部 `export const prerender = true`；构建后产物位于 `dist/client/shell-styles/*.css`、`dist/client/widget-data/*.json`、`dist/client/robots.txt`（内容：`User-agent: *` / `Disallow: /_astro/` / `Sitemap: <SITE>/sitemap-index.xml`）。`@astrojs/sitemap` 的 `sitemap-index.xml`、`sitemap-0.xml` 也在 `dist/client` 根目录。页面路由本身仍为 SSR，不预渲染。
- **Nginx 分工**（模板 `../himi-deploy/deploy/frontend/nginx/conf.d/himi.conf.example`）：`/api/`、`/_astro/`、`/assets/`、`/content/`、`/favicon/`、`/media/`、`/shell-styles/`、`/widget-data/` 用 `^~` 前缀直出；`/media/`、`/shell-styles/`、`/_astro/` 为 immutable 长缓存；`/robots.txt`、`/favicon.svg`、`/favicon.ico`（try_files 映射到 `/favicon/favicon.ico`）、`/site.webmanifest`、`/sitemap-*.xml` 为精确/正则静态；`/_image` 与公网 `/healthz` 直接 404；其余静态后缀 `try_files $uri =404`，不回退 Node。以后若要新增运行期 `.xml`/`.json`（如 `/rss.xml`）或 `.txt` 端点，须在该正则之前加例外，否则会被当作静态文件 404。
- **测试**：`tests/unit/static-images.test.ts` 覆盖 key 归一化、按请求档位过滤 srcset、fallback 取最大档、未命中返回 null、候选 URL 不含 `/_image`（不依赖真实 manifest，使用样本条目）。

## 6. HTTP 客户端（`shared/infrastructure/http/client.ts`，基于 ky 2.3.0）

- `createHttpClient({ apiBaseUrl, apiMock, mockHandlers, fetchImpl, timeoutMs, retryLimit })` 返回 `{ request, get }`；内部用 `ky.create()`（`throwHttpErrors: true`，`timeout` 为单次尝试超时，`totalTimeout: false` 保持“每次尝试独立超时”）。
- **重试**：仅 `GET`/`HEAD` 自动重试（默认 `retryLimit: 2`，可配置为 0 关闭）；重试条件为状态码 `408/429/500/502/503/504` 与网络错误；超时不重试（ky `retry.retryOnTimeout` 默认 `false`）；`POST/PUT/PATCH/DELETE` 不重试；退避由 ky 计算（默认 0.3s、0.6s…）。
- JSON 响应解析；`204` 返回 `undefined`；非 2xx（ky 抛 `HTTPError`，`error.response` 为最终响应、`error.data` 为已解析响应体）读取 ProblemDetails 并抛 `ApiError(kind="http", status, problem)`；网络错误 → `kind="network", status=502`；超时 → `kind="timeout", status=504`；成功但非 JSON/非法 JSON → `kind="parse", status=502`。
- 错误对象 `expose` 恒为 `false`，message 只供服务端日志/排查，不下发浏览器。
- 凭据/Cookie 由调用方通过 `headers` 显式传入（BFF 转发用），客户端不记录任何请求/响应内容。
- 资源级方法（如 `auth.me`、`auth.login`）在业务模块的 adapter 中按契约添加；骨架期只有通用 `request/get`。
- **依赖约束**：只有 `shared/infrastructure/http/` 可以 `import "ky"`；由 `tests/unit/architecture.test.ts` 静态检查，其他层违规会使测试失败。
- 业务模块出站请求的推荐结构：`domain/ports.ts` 定义端口接口（如 `AuthGateway`）→ `application` 用例通过构造/组合根注入使用 → `infrastructure/adapters/http-auth-gateway.ts` 用 `HttpClient` 实现，并负责 DTO ↔ 领域模型与错误映射；`application` 的单测用内存 fake 端口，不需要真实 HTTP。

## 7. 错误与日志

- `AppError`：统一错误基类（`code`/`status`/`expose`）；`ApiError` 继承之。
- `createLogger`：JSON 行日志 `{ time, level, message, meta? }`；调用方不能把 Cookie、令牌、密码、请求体原文传入 `meta`。
- 错误页只用固定 i18n 文案；不向浏览器输出内部地址、配置或堆栈。
- 骨架期未配置全局限流/告警；由 himi-api 限流与运维监控覆盖（第 4 部分完善）。

## 8. 安全基线（已落地部分）

- 安全响应头由 middleware 统一附加（见 §4）。
- 生产 `HOST` 必须回环（PRD 部署约定）。
- 错误页 `noindex`、no-store；`/healthz` 为 no-store。
- 无 localStorage/sessionStorage 使用；无第三方脚本/请求（骨架期零外部依赖）。
- 待办（业务阶段）：会话校验接入（模块 11）、CSRF 策略、CSP、受保护路由 `noindex` 与缓存头、登录态响应 `Cache-Control: private, no-store`。
- 过渡态偏差（restore-theme）：恢复的旧主题使用 localStorage 保存主题/设置并引入旧主题依赖；S2 重写时按本安全基线收敛；旧主题页面当前只输出站点配置语言（zh_CN）。

## 9. 扩展指南：新增业务模块

1. **契约先行**：在 `../Himi接口契约.md` 对应资源章节写接口（方法、路径、字段、错误、权限），评审。
2. 在 `src/shared/contracts/` 增加跨上下文接口签名与请求/响应 DTO 类型（接口与类型同处，经 `index.ts` 导出；仅模块内部使用的领域类型放 `domain/`、wire DTO 放 `infrastructure/`、ViewModel 放 `application/`，不塞进契约）。
3. 新建 `src/modules/<name>/`：
   - `domain/`：类型、纯校验函数（浏览器与 Node 共用）、状态规则；需要调用外部服务或允许替换数据边界时，在 `domain/ports.ts` 定义端口接口（不为了形式给纯静态/纯函数模块造空端口）；
   - `infrastructure/`：实现 `domain` 端口，`adapter` 接收或使用 `HttpClient` 调 `himi-api`（只有这一层发请求），做 DTO ↔ 领域模型与错误映射；只有存在外部能力时才创建；
   - `application/`：用例编排与页面数据装配（`service.ts`）、模块页面片段（`pages/`）、可交互岛（`components/`）；服务通过工厂参数接收端口，不导入 `infrastructure` 或 `shared/infrastructure`；
   - `index.ts`：模块公开出口与组合根装配工厂（存在 `infrastructure/` 时必需）；只导出跨模块允许使用的类型/工厂，不深导出 adapter；工厂接收它需要的 `RuntimeDependencies` 子集，实例化端口实现并注入 application；
4. 在 `src/host/services.ts` 中把 `RuntimeDependencies` 传给模块工厂，把模块服务加入 `Services`；在 `src/pages/` 新增路由薄壳（只装配组件与调用 `Astro.locals.services` 的模块服务，不自行创建 adapter）；需要受保护的路由登记到 `src/crosscutting/guards/guards.ts` 的 `ROUTE_GUARDS`（并在中间件接入会话校验后生效）。请求级数据（Cookie、locale、requestId）由 middleware 或页面显式传入用例/工厂，不能放进进程级单例；Svelte 组件用 props/端点回调获得客户端能力，不用 `setContext` 实现服务端 DI。
5. 文案加入 `src/crosscutting/i18n/dictionaries/zh-CN.ts` 与 `en.ts`（两边同步）。
6. 补 Vitest 测试（校验、adapter 映射、guards 等）并运行 `pnpm check`、`pnpm test`、`pnpm build`。
7. 同步文档与 `../Himi接口契约.md`/部署文档。

## 10. 明确的未实现边界（截至 2026-12-31）

- **过渡态（restore-theme）**：页面组合在 `modules/<name>/application/pages/`（PR-D 薄壳），PR-D 过渡期内容区仍引用恢复的旧 `himi-web` 主题渲染；PR-F1/F2a 已把应用布局、顶栏、页脚、移动抽屉、侧栏、音乐栏、搜索、显示设置、右键菜单、横幅、分类栏与浮动控件迁到 `shared/ui/` 共享壳层并按请求 locale 输出中/英文，旧主题内容区语言仍取站点配置 zh_CN（运行时 en 全站切换待逐页重写）；`/projects/`、`/skills/` 返回 404（无重定向）；Swup 外壳随外观保留。3B 的旧分层页面组件保留供重写参考。
- **S2 重写进度**：PR-A（构建期源码外移）、PR-B（样式/令牌归位）、PR-C（核心目录归位）、PR-D（页面薄壳 + `LEGACY_MODULE_PAGE_ALLOWLIST`）、PR-E1（i18n 统一到 `crosscutting/i18n/`，共用 zh-CN/en 字典，删除 `i18n/legacy/`）、PR-E2（站点/主题运行时迁入 `crosscutting/site`、`crosscutting/theme`，旧路径仅留兼容 shim，`@constants/` 移除）、PR-F1（顶栏/页脚/移动抽屉迁入 `shared/ui/` 共享壳层，导航统一 `crosscutting/site/navigation.ts`，按 locale 渲染，删除 4 个旧壳层组件）、PR-F2a（应用布局 `AppLayout` 与内容壳层/脚本迁入 `shared/ui/`，删除旧 `Layout.astro`、`MainGridLayout.astro` 与旧壳层组件）已完成；后续按页面切片重写内容区/Swup 并最终删除旧主题目录及兼容 shim。
- 文章真实列表/详情/分页、自定义 permalink（模块 7，依赖 `himi-api` 文章接口；当前不造假数据）。
- 工具的 CRUD/详情/搜索（模块 9；当前只读展示 himi-content 静态配置与数据）。
- 音乐播放器、内容搜索、RSS/sitemap、分类/标签等页面（业务阶段按 PRD）。
- 账号/认证/受保护路由（模块 11）：`ROUTE_GUARDS` 为空；中间件对命中规则的请求暂一律 302 登录入口，且尚无 `/login` 页面。
- 管理端、RBAC 界面（模块 12/13）。
- 页面预渲染/静态快照、Pagefind（新方案不使用 Pagefind；搜索走 himi-api，见 PRD PUB-04）。
- 公共页面缓存策略（当前公开页 `no-cache`，错误页/`/healthz` no-store；OpenResty 缓存在第 4 部分定稿）。
- CSP 与更细的权限策略、限流、告警。
- Playwright 端到端（按需在业务模块加入）。
- 内容缺口：`site.yaml` 引用的 favicon 文件在 `himi-content/public` 中不存在（当前沿用 himi 仓库自带 `/favicon.svg`）。
- H2 已落地：本地图构建期预生成 WebP/AVIF（`/media/images/**`）与 `robots.txt`/`shell-styles`/`widget-data` 预渲染；`/_image` 已不再被页面使用并由 Nginx 模板屏蔽。图片优化端点本身仍随 Astro 存在，仅作关闭项的兜底说明。

## 11. 决策记录

| 日期 | 决策 | 理由 |
| --- | --- | --- |
| 2026-12-31 | 使用 Astro 7.5.5 + `@astrojs/node` 11.2.3 standalone（`output: "server"`），不使用 `hybrid`/预渲染页面 | PRD ARCH-03 全站 SSR |
| 2026-12-31 | TypeScript 固定 **6.0.3**（不用 7.x） | `@astrojs/svelte` 9.1.7 与 `@astrojs/check` 0.9.12 的 peerDependencies 为 `^5.3.3 \|\| ^6.0.0` |
| 2026-12-31 | 依赖版本精确固定（无 `^`），`packageManager: pnpm@11.28.2`，`engines.node >=26.13.0` | 可复现构建；与 `himi-deploy` 约定一致 |
| 2026-12-31 | 首个模块为 `system`（占位），不预建业务模块 | 基础设施阶段不开展业务 |
| 2026-12-31 | `loadConfig` 在请求时读取 `process.env`；生产强制 `HOST=127.0.0.1` | 运行期可覆盖、避免误暴露公网 |
| 2026-12-31 | `trailingSlash` 使用默认 `ignore`（未强制） | 骨架期 `healthz` 与页面路由行为待业务路由定稿后再统一规范 |
| 2026-12-31 | 出站 HTTP 统一使用 **ky 2.3.0**，封装在 `shared/infrastructure/http/client.ts`；仅 `GET/HEAD` 自动重试 | 经对比选型（无额外依赖、原生 fetch 兼容、内置超时/重试/JSON）；由架构测试限制 ky 只允许出现在共享 HTTP 客户端 |
| 2026-12-31 | 模块出站端口接口定义在 `domain`，`application` 依赖端口，`infrastructure` 实现端口 | 遵循 ARCH-06 依赖方向；application 可用 fake 端口单测，infrastructure 可替换 |
| 2026-12-31 | 类型落位：跨上下文接口签名与共享 DTO 放 `shared/contracts`（自包含），领域类型/端口类型留 `domain`，wire DTO 留 `infrastructure`，页面数据/ViewModel 留 `application`；`Pagination<T>` 泛型化；架构测试扩展锁定跨模块边界 | 避免隐式跨上下文依赖与 `unknown` 强转；规则可被静态验证 |
| 2026-12-31 | 内容同步在构建前执行（`scripts/content/sync.mjs`）：配置白名单 6 文件、数据 TS 由 Node 26 类型剥离加载后转 JSON、文档/静态资源按固定映射物化到 `src/generated/content` 与 `public`，并生成 manifest | 单一源与可校验；新 himi 不继承旧同步实现；物化产物可重建 |
| 2026-12-31 | 旧 `himi-content/config` 仅迁移当前 6 个配置文件（site/profile/projects/skills/music/footer），其余配置域暂不支持 | 导航/评论/公告等属于后续业务页面；严格白名单避免静默忽略 |
| 2026-12-31 | 公共仓 CI 使用 `tests/fixtures/content` 夹具；真实内容由 `himi-content` 调用本仓 `content-validate.yml` 校验，发布构建用真实内容 | 私有内容仓不可公开拉取；夹具只验证管线，不冒充验收 |
| 2026-12-31 | 公共内容页按 `home` / `articles` / `tools` / `about` 四个模块迁移；保留 `/projects/` 为工具页唯一主入口，`/tools/` 与 `/skills/` 在 Astro 路由层 301 | 第 3B 部分方案（已批准）；兼容旧路由、不建重复页面 |
| 2026-12-31 | 文章在 `himi-api` 接口未建前只渲染空态，不接旧静态文章、不造假数据；`about.md` 与技能数据经 `@/crosscutting/content` 读取 | 单一数据源（PRD DATA-06/DATA-07）与第 3B 范围 |
| 2026-12-31 | 关于页 Markdown 由服务端 `markdown-it` 15.0.1 渲染（`html:false`、相对图片改写、`loading="lazy"`/`decoding="async"`、外链 `noopener noreferrer`）；仅服务端使用 | 不引入客户端依赖、可测试、防内容注入 |
| 2026-12-31 | `SiteLayout` 统一主导航（首页/文章/工具/关于）、页脚与主题切换（`data-theme` + localStorage `himi-theme`，默认跟随系统）；`Icon` 使用内联 SVG，缺失图标回退字母缩写 | 3B 共享 UI、零外部图标请求、语义令牌不硬编码颜色 |
| 2026-12-31 | Biome 对 `**/*.svelte` 关闭 `noUnusedVariables`（Svelte 模板中的引用无法被 Biome 解析，会产生误报） | 保留其余规则的有效信号，避免误报阻塞 |
| 2026-12-31 | restore-theme 过渡：从旧 `himi-web` 恢复主题组件/布局/样式/音乐栏/Swup，页面由旧主题渲染；`scripts/theme/sync.mjs` 物化 `src/content`、`src/data`、`src/user/user-config.ts`、`src/assets/images`、`src/config/FooterConfig.html`；字体 `src/assets/fonts/` 入仓 | 用户要求最大程度保留旧站外观（含音乐栏与 Swup 外壳）；S2 将按新分层彻底重写并删除旧主题代码 |
| 2026-12-31 | 用户选方案 1：取消应用级 301；工具页唯一主路由改为 `/tools/`；删除 `src/pages/projects.astro`、`skills.astro`，`/projects/`、`/skills/` 返回 404；导航直接指向 `/tools/` 与 `/about/#skills` | 不保留旧链接；上方“保留 `/projects/` 主入口、`/tools/`/`/skills/` 301”的决策作废 |
| 2026-12-31 | S2 PR1a 过渡棘轮：旧主题目录为只减不增存量；`modules/`、`shared/`、`crosscutting/`、`host/` 禁止引用旧主题；`pages/` 旧主题引用只允许 `LEGACY_PAGE_ALLOWLIST` 条目 | 用测试锁住“只减不增”，避免迁移中继续扩散两套架构 |
| 2026-12-31 | Icon 单一实现迁至 `src/shared/ui/atoms/Icon.svelte`（含 `.d.ts`）；`@iconify/svelte` 的 tsconfig/Vite 别名、`shared/ui/atoms/Icon.astro` 指向它；`src/components/atoms/display/Icon.svelte` 仅为旧组件包装 | 消除两套图标实现；虚拟集合仍由 integration 生成；PR6 删除旧包装 |
| 2026-12-31 | S2 PR-B 外壳基础收口：`src/styles/theme/` 收纳旧主题样式（`main.css`、`font-faces.css`、`markdown/**` 等 37 个文件由 `src/styles/*` 移入，`@source` 相应指向 `../../`），旧主题设计令牌由 Stylus 编译为 `src/styles/theme/tokens.css` 并删除 `src/crosscutting/styles/tokens.styl`，`src/styles/global.css` 保留为新层入口；`src/config/*`、`src/constants/*` 的迁移暂缓（仍然依赖 `src/types/*` 旧主题类型），随 S2 各页面切片一并迁入 | PR-B 先把样式与令牌归位到可删除的 `theme/` 边界，避免旧主题样式与新层样式混在 `src/styles/` 根；config/constants 若在此刻搬入 `crosscutting` 会让新层引用旧主题 `types`，触发架构棘轮测试 |
| 2026-12-31 | S2 PR1b 设计令牌迁至 `src/crosscutting/styles/tokens.styl`（`src/layouts/Layout.astro` 引入，旧主题边界内）；旧主题 i18n 运行时迁至 `src/crosscutting/i18n/legacy/`（只保留 en/zh_CN，语言取生成后的 site 配置），新分层 i18n 保留在 `src/crosscutting/i18n/`；`tests/unit/architecture.test.ts` 锁定 legacy 子目录为旧主题存量且新层不得引用它 | PR1b 先冻结旧主题的令牌与 i18n 边界，S2 后续切片把样式与文案迁入新分层后再删 legacy |
| 2026-12-31 | 字体检查 `scripts/fonts/check-fonts.mjs` 扫描 dist 的 `.html/.css/.mjs/.js`（纯 SSR 的 `@font-face` 内联在 server chunk），资源 URL 在 `dist/client` 解析，同时校验 woff2 与字体预算；`build` 末尾执行 | 修复纯 SSR 下只扫 html/css 曾报 0 个字体的问题；当前 4 个 woff2 共 305.4 KB（预算 6144 KB） |
| 2026-12-31 | H2：静态图片改为构建期 sharp 预生成多宽度 WebP/AVIF 到 `public/media/images/**`（manifest 为 `src/generated/images/manifest.ts`），页面不再用 `getImage`/`/_image`；`shell-styles`、`widget-data`、`robots.txt` 加 `prerender = true`；Nginx 模板新增静态直出并屏蔽 `/_image` 与公网 `/healthz` | 去掉运行时图片优化对容器内 `client/` 的依赖与每请求生成成本；静态文件由 Nginx 直接缓存，Node 只处理 SSR 页面 |
| 2026-12-31 | S2 PR-A：构建期源码移出 `src/`——`src/integration` → `build/integration`、`src/plugins` → `build/plugins`；`astro.config.mjs` 引入 `./build/integration/index.ts`；`ResolvedHimiPaths` 新增 `buildDir` 以加载 expressive-code 插件；`src/` 仅 4 个 adapter（`utils/{acfun,bilibili,youtube}.ts`、`utils/markdown-assets.ts`）可越界，由 architecture 测试 shrink-only 锁定 | 构建期代码不应与浏览器/SSR 运行时源码同处 `src/`，为 S2 重写清出边界；目录 rename 被外部句柄卡住时改用逐子项 `git mv`，不改策略不绕沙箱 |
| 2026-12-31 | S2 PR-C：核心目录归位——`src/utils` → `src/shared/utils`、`src/types` → `src/shared/types`、`src/constants` → `src/shared/constants`、`src/config` → `src/crosscutting/config/legacy`（与新层 `src/crosscutting/config/index.ts` 并存，旧配置整体下沉 legacy）；`@utils/`、`@constants/` 别名（tsconfig + `build/integration/aliases.ts`）改指新路径，新增 `@config/` → legacy；`build/integration` 中 `utils/`、`i18n/`、`config/` 的字面路径与 `build/plugins/markdown/manifest.json` 的 `registeredIn` 同步更新；`himi-content/data/*.ts` 的类型导入改为 `@/shared/types/*`，`anime.ts` 的相对导入改为别名 | 旧主题的 types/constants/utils/config 与新层同处 `src/` 根，物理目录不收敛就无法建立“新层不得引用旧主题”的边界；config 保留 `legacy/` 子目录以沿用只减不增的棘轮；`src/components`、`src/layouts` 不动，随 S2 各页面切片重写后再删 |
| 2026-12-31 | S2 PR-D：页面组合从 `src/pages` 迁入 `modules/<name>/application/pages/*.astro`，`src/pages` 改为薄壳（路由解析、配置开关守卫）；`tests/unit/architecture.test.ts` 新增 `LEGACY_MODULE_PAGE_ALLOWLIST` 锁定过渡期引用旧主题的 4 个模块页面；`src/pages/about.astro`、`tools.astro` 暂留 `LEGACY_PAGE_ALLOWLIST`（仅配置开关 import），`components/layouts` 边界不动 | 页面归属模块应用层，后续逐页重写时把旧主题引用逐个替换并从白名单移除；保持 components/layouts 原归属避免大爆炸搬迁 |
| 2026-12-31 | S2 PR-E1：i18n 统一到 `src/crosscutting/i18n/`——删除 `i18n/legacy/`，旧主题兼容入口 `i18n(key)`/`active-locale.ts`/`i18nKey.ts`/`locales.ts`/`translation.ts` 与新层 `index.ts` 同目录；旧语言模块合并进 `dictionaries/{zh-CN,en}.ts`（403/403 键，en 通过类型约束覆盖 zh-CN）；`@i18n/*` 别名改指新目录，字典改普通字符串 key（不再依赖 enum 计算键或 `i18nKey-runtime`）；旧主题 UI 仍按站点配置 `zh_CN` 渲染，运行时 en 待 S2 重写壳层 | 取消两套 i18n 运行时/两套词典对峙，新老代码共用一份 key 与译文；运行时按 locale 显式解析只适用于新分层，旧主题兼容 API 保留至壳层重写 |
| 2026-12-31 | S2 PR-E2：站点与主题运行时统一到 `src/crosscutting/site/`（types、constants、icon、config-overlay、site-config、expressive-code-config）与 `src/crosscutting/theme/`（mc-types、mc-utils、preferences-storage、theme-utils、setting-utils、default-scheme-style）；`scripts/theme/sync.mjs` 物化 `crosscutting/site/generated-user-config.ts`；删除 `src/shared/constants/`、`src/user/` 与 `@constants/` 别名，旧路径只保留 5 个兼容 shim 且以相对 `.ts` 路径导入（供 Node 直接加载）；`tests/unit/architecture.test.ts` 锁定运行时位置与旧路径 shim | 旧主题组件直接复用新分层运行时，消除新层引用旧主题的根源；shim 仅作过渡，壳层重写后清理 |
| 2026-12-31 | S2 PR-F1：旧主题顶栏/页脚/导航抽屉/页脚条重写为 `src/shared/ui/organisms/{TopAppBar.astro,Footer.astro,SiteNavigationDrawer.svelte}` 与 `src/shared/ui/atoms/FooterBar.astro`；新增 `crosscutting/site/{navigation,route-key,url}.ts`；`MainGridLayout.astro` 引用新壳层，删除 4 个旧组件；壳层按 `Astro.locals.locale` 渲染 zh-CN/en 文案，导航为首页/文章/工具/关于（`/tools/` 唯一入口） | 外壳先脱离旧主题并覆盖真实 SSR，再逐页重写内容区；导航名称统一走新层 i18n，旧主题 active-locale 暂无 en 切换导致中英混显；`FooterBar` 文案改为必填 props 避免组件内硬编码 |
| 2026-12-31 | S2 PR-F2a：应用布局重写为 `src/shared/ui/layouts/AppLayout.astro`（壳层样式由 `layouts/styles/app.css` 聚合，`shell-layout.ts`/`shell-styles.ts` 管理配置与样式表）；侧栏、音乐栏、搜索、显示设置、右键菜单、横幅、分类栏、浮动控件及脚本迁入 `src/shared/ui/{organisms,scripts,media}`；删除旧 `src/layouts/{Layout,MainGridLayout}.astro` 与旧壳层组件（含 14 个旧壳层/支撑文件）；4 个模块页面改用 `AppLayout`；新增 `tests/unit/shell-scripts.test.ts` | 页面只需组合 `AppLayout`，应用布局与内容壳层彻底脱离旧主题；共享壳层按 locale 渲染；旧主题内容组件保留至逐页重写 |
| 2026-12-31 | S2 PR-G1：固化目标顶层目录（`assets/`、`crosscutting/`、`generated/`、`host/`、`modules/`、`pages/`、`shared/`、`styles/`；根文件 `env.d.ts`、`middleware.ts`）与只减不增过渡顶层（`components/`、`content/`、`data/`；旧根文件）；`generated/` 为机器生成区、`styles/` 为全局入口长期保留；新增 `host/runtime.ts` 的 `RuntimeDependencies` 作为模块工厂依赖基线；架构测试锁定顶层清单、有 infrastructure 模块必须含 `domain/ports.ts` 与 `index.ts`、application 不依赖基础设施/HTTP、domain 不依赖外层/HTTP、模块 infrastructure 仅模块自身与其 index 可引 | 将“目录过渡栈”和“DDD 依赖倒置”从文档约定变成可复现的静态约束；不为一刀切强迁必要目录，也不为纯静态/健康模块制造空端口；host 仅经模块工厂装配，服务端 DI 不使用 Svelte 组件上下文 |
| 2026-12-31 | S2 PR-G2：关于页重写为新分层——`modules/about` 增加 `domain/model.ts`（`AboutContent`）、`domain/ports.ts`（`AboutGateway`）、`infrastructure/about-gateway.ts`（经 `getAboutDocument`/技能配置读取内容）、`index.ts` 工厂与 `application/components/SkillSection.svelte`、`application/pages/AboutPage.astro`；`host/runtime.ts` 注入 adapter，`host/services.ts` 经 `createAboutService` 装配；删除旧 `components/content/Markdown.astro`、`molecules/SkillCard.svelte`、`organisms/SkillSection.svelte`、旧 `aboutConfig` 与模块内旧 `application/components/SkillSection.astro`，`LEGACY_MODULE_PAGE_ALLOWLIST` 移除 `about`；Markdown 标题 slug/anchor 规则与 `linkify:false` 经 `crosscutting/content/markdown.ts` 统一，`AppLayout` 加载 `styles/global.css` | 继续按页收敛旧主题存量；关于页的内容读取经端口隔离以便用例可测；保留旧站标题锚点与纯文本自动链接行为；新分层页面需要全局语义令牌 |
