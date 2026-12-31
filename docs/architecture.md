# himi 架构说明（ADR）

> 状态（2026-12-31）：基础设施第 2/3/3B/4 部分与 H2 已上线；S2 主题重写已完成，四个公开内容页全部为新分层，旧 `himi-web` 主题代码与兼容层已删除，S2 验收后进入业务开发（模块 2 起）。代码变更尚未部署时，线上仍指向上一个 H2 release（以 `../himi-deploy/docs/deployment.md` 为准）。需求依据：`../Himi产品需求分析.md` v2.0（ARCH-01～10）、`../Himi基础设施交接.md`、`../Himi接口契约.md` v0.2。本文记录当前已落地的结构与明确的未实现边界。

## 1. 目标与形态

- 独立前端仓（无上游模板），全站 **SSR**：`output: "server"` + `@astrojs/node` standalone；页面在请求时由 Node 渲染，不为页面启用构建期预渲染。仅静态端点与 `robots.txt` 显式 `prerender = true`，`sitemap` 由构建期生成。
- 构建产物：`dist/client/`（CSS/JS/静态资源）与 `dist/server/`（Node 入口 `entry.mjs`）。
- **Node BFF**：浏览器只与本站同源交互；登录态读写由 Node 页面动作/路由处理器接收、校验并转发到 `himi-api`（WireGuard 内网 `10.8.0.1 → 10.8.0.2:8080`），`Set-Cookie` 由 `himi-api` 下发并经 Node 透传；OpenResty `/api/` 直连只保留给契约明确允许的公开只读接口/健康探测。
- 部署拓扑：OpenResty（HTTPS、页面 `location /` 反代 `127.0.0.1:4321`、静态前缀直出、`/api/` 代理）→ Node 26 仅监听回环 → `himi-api`。
- **S2 终态**：对外路由为首页 `/`、文章 `/archive/`、工具 `/tools/`（唯一主入口）、关于 `/about/`（`#skills` 锚点）与 `/healthz`；`/projects/` 与 `/skills/` 返回 404，不设重定向。四页分别由 `modules/{home,articles,tools,about}` 前端的 `application/pages/*.astro` 渲染，`src/pages/*.astro` 只是路由薄壳。唯一外壳为 `shared/ui/layouts/AppLayout.astro` 与其下的共享组件；保留旧站的侧栏、音乐栏、搜索、显示设置、主题切换与 Swup 外壳行为，但源码全部位于新分层。全站公开内容与共享壳层按请求语言（`zh-CN`/`en`）输出；首版只支持这两种语言。

## 2. 目录与职责

`src/` 顶层目录固定为 `assets/`、`crosscutting/`、`generated/`、`host/`、`modules/`、`pages/`、`shared/`、`styles/`，根文件仅 `env.d.ts` 与 `middleware.ts`；由 `tests/unit/architecture.test.ts` 终态断言锁定，不再存在旧主题目录、旧兼容目录或旧别名。

```text
src/
  pages/                    Astro 路由薄壳（index/archive/tools/about、404/500、robots.txt、shell-styles、widget-data）
  middleware.ts             请求入口横切：requestId、服务装配、locale、守卫匹配、安全响应头
  env.d.ts                  全局与模块声明（virtual 图标/字体模块、App.Locals、Window）
  host/                     组合根：runtime.ts 定义 RuntimeDependencies；services.ts 只经各模块 index.ts 工厂组装 Services
  modules/<name>/           业务模块（限界上下文）
    application/            service（用例/ViewModel）、pages/*.astro（页面组合）、components（Svelte 岛）
    domain/                 模型、纯规则；需要外部能力或可替换数据边界时在 ports.ts 定义端口
    infrastructure/         端口实现与 adapter（调用 himi-api / 读取内容等），DTO ↔ 领域映射
    index.ts                公开出口与装配工厂（存在 infrastructure 时必需）
  shared/
    ui/                     通用 UI 与共享壳层：
      layouts/              BaseLayout、AppLayout、shell-layout.ts、shell-styles.ts、styles/{app,textures}.css
      atoms/                Icon（.svelte + .astro 入口）、FooterBar、ConfigCarrier、ImageFallback、UmamiRuntime
      molecules/            ThemeToggle
      organisms/            TopAppBar、Footer、SiteNavigationDrawer、SideBar、BannerStage、CategoryBar、ContextMenu、
                            DisplaySettings、FloatingControls、LightDarkSwitch、RouteProgress、Search、Snackbar、
                            music/**、sidebar/**、overlay/**
      scripts/              壳层客户端脚本（Swup/显示设置/目录/图片灯箱等）
      media/static-images.ts 读取静态图片 manifest 的 helpers
    infrastructure/         共享基础设施：http/client.ts（基于 ky 的 HttpClient）
    contracts/              跨上下文契约（自包含类型/常量；ProblemDetails、Pagination<T>、健康检查响应等）
  crosscutting/             横切能力：i18n、logger、error、guards、content，以及站点/主题运行时
    i18n/                   translate()/translator()、dictionaries/{zh-CN,en}.ts、locale 解析
    site/                   站点配置与运行时：types/constants/icon/config-overlay/site-config/fonts/font-options/
                            shell-config/navigation/route-key/url/expressive-code-config、generated-user-config.ts（物化）
    theme/                  主题运行时：mc-types、mc-utils、preferences-storage、theme-utils、setting-utils、default-scheme-style
    content/                生成内容的类型化入口、资源 URL 解析、服务端 markdown-it 渲染
  generated/content/        物化产物（gitignored）：config/*.json、data/*.json、documents.json、manifest.json
  generated/images/         manifest.ts（gitignored，由 images:build 生成）
  styles/                   global.css（全局入口）+ app/**（tokens.css、font-faces.css、markdown/**）
  assets/fonts/             入仓字体（长期保留：Yozai-Medium.ttf）
scripts/
  content/                  pipeline.mjs（校验/映射/物化）、sync.mjs（CLI）
  images/                   build-static-images.mjs（sharp 预生成 /media 图片 + manifest）
  fonts/                    check-fonts.mjs、asset-path.mjs
build/integration/          仅 index.ts（Astro 集成装配）、fonts.ts（字体子集）、icons.ts 与 vite/icon/collections.ts
tests/unit/                 Vitest：配置、i18n、guards、http、架构边界、内容管线、静态图片、模块用例
  fixtures/content/         CI/单测最小内容夹具（不是真实内容）
public/                     favicon、site.webmanifest 等入仓静态文件；public/assets、public/content 为内容同步物化产物，
                            public/media/images 为图片构建产物（后两者不手改）
docs/                       ADR 与开发指南
```

- `build/integration/**` 只服务构建（Astro 配置、字体子集、图标集合）；`src/**` 不得 import `build/**`，由架构测试断言。浏览器端与 SSR 运行时不依赖构建期代码。
- `generated/` 是机器生成区；`styles/` 是全局样式入口；`assets/fonts/` 入仓长期保留。生成物不提交、不手改，只经唯一脚本生成。
- 旧主题迁移过程（restore-theme/S2 PR-A～G2）已在 S2 收尾删除 `src/components/`、`src/crosscutting/config/`、`src/shared/{types,utils}`、`src/styles/theme/`、`scripts/theme/`、`build/plugins/`、旧根类型/配置声明与所有旧别名。不要以兼容为名恢复它们。

## 3. 依赖规则（ARCH-06）

```text
pages → modules/<name>/application → modules/<name>/domain
                                   → shared/contracts
                                   → crosscutting（仅编排需要的共享能力，如 i18n）
modules/<name>/infrastructure → modules/<name>/domain + shared/infrastructure + crosscutting
modules/<name>/index.ts（公开装配出口；存在 infrastructure 时必需）
host → RuntimeDependencies + 各模块 index.ts 工厂 + shared/infrastructure/http（构建共享 HttpClient）
```

- 只有基础设施层可以发起外部 HTTP 请求（`shared/infrastructure/http` 或模块 `infrastructure`）；只有 `shared/infrastructure/http/` 可以 `import "ky"`。
- **端口与适配器（PR-G1）**：仅当模块需要外部能力或可替换数据边界时定义端口——`domain/ports.ts` 用领域语言声明能力（例如 `AuthGateway`、`AboutGateway`），`application` 的工厂以构造参数接收端口并在用例中使用（`create<Name>Service({ port, ... })`），`modules/<name>/infrastructure` 实现端口并负责 DTO ↔ 领域模型/错误映射（HTTP adapter 用共享 `HttpClient`）。纯静态内容读取或 `/healthz` 这类纯规则模块不造空端口。模块拥有 `infrastructure/` 时必须同时提供 `domain/ports.ts` 与 `index.ts` 装配工厂；`host` 组合根只调用工厂，把 adapter 注入 application，并在 `Services` 上暴露模块服务给页面（页面不自行 `new` adapter）。`application` 不得依赖任何 `modules/*/infrastructure`、`shared/infrastructure`、`ky` 或直接 `fetch`；无构造注入的模块可导出无依赖工厂。
- **请求级注入**：模块服务与 adapter 按请求创建；Cookie、`requestId`、locale 等请求数据作为工厂或用例的显式参数传递，不能放进进程级可变单例。服务端 DI 不使用 Svelte `setContext`/`getContext`（那是组件树内上下文）；后者只可在确有父子组件共享需求时用于纯 UI 能力，不是服务容器。
- 模块组件不得直连 HTTP 或读取服务端状态；浏览器交互经页面动作/路由处理器调用应用服务。
- 跨模块只能经 `shared/contracts` 或模块公开出口（`modules/<name>/index.ts`）；禁止反向依赖与跨模块内部深导入。`pages` 只可调用 `modules/<name>/application/...` 或模块公开出口；`modules/<name>/infrastructure` 仅限本模块 infrastructure 与其 `index.ts` 引用，其他模块和 `host` 都不得直接深导入。
- **类型落位**：

  | 类型类别 | 落位 |
  | --- | --- |
  | 跨上下文共享接口签名、请求/响应 DTO、共享枚举/ID/错误码 | `src/shared/contracts/<context>.ts`（接口与类型同处，经 `index.ts` 导出） |
  | 模块自己的实体、值对象、出站端口接口及其领域类型 | `modules/<name>/domain/`（默认不对外） |
  | 与 `himi-api` 对应的 wire DTO | `modules/<name>/infrastructure/`；adapter 做 DTO ↔ domain 映射 |
  | 页面数据、ViewModel、用例编排内部类型 | `modules/<name>/application/`（不进 contracts） |

  `contracts` 只含编译期类型与常量字面量，不依赖 `host`/`modules`/`infrastructure`/`crosscutting`（文件自包含）。跨上下文共享的查询/服务接口在契约中定义签名，由对应模块 `infrastructure` 实现、由 `host` 装配。
- 静态检查由 `tests/unit/architecture.test.ts` 断言：顶层目录/根文件终态清单、旧目录与旧别名不回归、`src` 不依赖 `build/**`、`domain` 不引 application/infrastructure/host/shared-ui/HTTP、`application` 不引模块或共享 infrastructure/`ky`/`fetch`、有 `infrastructure/` 的模块必须有 `domain/ports.ts` 与 `index.ts`、模块基础设施只在自身 infrastructure 与 `index.ts` 可见、`shared/ui` 不引基础设施/host/modules、`ky` 只在共享 HTTP 客户端、`contracts` 自包含、跨模块只经 contracts 或模块公开出口、四个公开页使用 `AppLayout`、Icon 唯一实现在 `src/shared/ui/atoms/Icon.svelte`。类型层契约由 `tests/unit/contracts.test.ts` 覆盖。

## 4. 一次请求的生命周期

1. 浏览器 → OpenResty（HTTPS 443）。
2. 页面请求（`location /`）→ 反代 `http://127.0.0.1:4321`（Node 26；静态资源由 OpenResty 从 `current/client` 直出）。
3. `middleware.ts`：
   - 生成 `requestId`（UUID），放入 `locals.requestId` 并附加响应头 `X-Request-Id`；
   - `createServices(process.env)` 装配 `config`/`logger`/`http` 并调用各模块 `index.ts` 工厂组成 `locals.services`（`host/runtime.ts` 定义 `RuntimeDependencies`）；
   - 从 `Accept-Language` 解析 `locale`（`zh-CN`/`en`，缺省 `zh-CN`）放入 `locals.locale`；
   - 路由守卫匹配（`ROUTE_GUARDS` 当前为空；骨架期所有请求放行，命中规则时 302 到 `loginPath?next=...`）；
   - `next()` 后统一附加安全响应头（`X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`、`Permissions-Policy`）。
4. Astro 路由渲染：`src/pages/{index,archive,tools,about}.astro` 是薄壳，解析路由与配置开关后渲染对应 `modules/<name>/application/pages/*.astro`；页面使用 `shared/ui/layouts/AppLayout.astro`。首页经 `HomeGateway` 取得站点资料/横幅并渲染，文章页当前只渲染空态，工具页经端口服务产出 ViewModel 后由 `ToolCatalog.svelte` 展示分类筛选，关于页经 `AboutGateway` 读取 `content/spec/about.md` 与技能数据并以服务端 Markdown 渲染。导航来自 `crosscutting/site/navigation.ts`，壳层按 `Astro.locals.locale` 输出中/英文。
5. 响应 HTML：公开内容页设置 `Cache-Control: no-cache`（`CACHE_CONTROL.publicPage`，公共缓存策略后续定稿）；JSON 端点 `/healthz/` 返回 `{"status":"ok","timestamp":...}`。
6. 未匹配路由 → `404.astro`（404 + `noindex` + no-store）；未捕获异常由 Astro 渲染 `500.astro`（固定 i18n 文案，不暴露堆栈/内部地址）。
7. 无旧链接重定向：`/tools/` 唯一工具入口（200）；`/projects/`、`/skills/` 无路由（404）；技能清单固定 `/about/#skills`。

> 登录态页面（`/login`、`/register`、`/me`、`/admin` 等）在业务模块阶段实现；公开内容页已全部落地。

## 5. 配置（运行时）与内容同步（构建期）

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | 生产环境强制 `127.0.0.1`，否则 `loadConfig` 抛 `CONFIG_INVALID` |
| `PORT` | `4321` | 1–65535 的整数 |
| `HIMI_API_BASE_URL` | `http://10.8.0.2:8080` | 仅接受 `http:`/`https:`；去掉末尾 `/` |
| `HIMI_API_MOCK` | `false` | `true` 时 HTTP 客户端不发网络请求，查找 `"METHOD /path"` 的 mock handler；无 handler 抛 `ApiError(kind=mock, status=503)` |
| `NODE_ENV` | `development` | `production` 时日志级别为 `info` |

配置在请求时通过 `loadConfig(process.env)` 读取（不是构建期注入）；`.env.example` 为模板，`.env` 不入库。

### 5.1 内容同步与内容模型

- **单一源**：`himi-content` 是唯一内容源；本仓只通过 `scripts/content/sync.mjs`（内部 `pipeline.mjs`）在 `dev` / `build` / `check` / `test` 前物化（`start` 直接启动已构建产物，不重新同步）；不手改 `src/generated/content/**`、`src/crosscutting/site/generated-user-config.ts`、`public/assets/**`、`public/content/**`。默认内容仓路径 `../himi-content`，可用 `CONTENT_DIR` 或 `--content-dir` 覆盖；`--validate` 只校验不写盘，`--check` 比对磁盘产物与内容源（不一致退出 1）。
- **配置（白名单）**：`config/site.yaml`、`profile.yaml`、`projects.yaml`、`skills.yaml`、`music.yaml`、`footer.html` → `src/generated/content/config/*.json`；取值经 `defaults + deepMerge（对象递归合并、数组整体替换）` 与严格校验（未知键、未知配置文件、类型、分类唯一、重名等直接失败）。同步同时物化 `src/crosscutting/site/generated-user-config.ts`（站点与主题运行时读取的站点覆盖）；其他配置域当前不支持，新增须先改 `CONFIG_SOURCES`/校验/类型与本文。
- **数据**：`data/*.ts`（skills/projects/music/timeline/anime/compass/devices/friends/games）在同步时由 Node 26 原生类型剥离加载（不执行网络与第三方代码），校验后序列化为 `src/generated/content/data/*.json`，并经 `crosscutting/content/index.ts` 类型化导出。
- **文档**：`content/**/*.md` → `documents.json`（键为相对 `content/` 的 POSIX 路径）；`content/spec/about.md` 为必需文档；`content/` 下非 Markdown 文件 → `public/content/**`。
- **静态资源映射**：`assets/**` → `public/assets/**`（URL `/assets/...`）；`public/**` 原样 → `public/**`；`content/` 非 Markdown → `public/content/**`。`resolveContentAssetUrl` / `resolveDocumentAssetUrl` 负责 URL 解析，文档相对路径越出 `content/` 根时返回空字符串。
- **manifest**：`src/generated/content/manifest.json` 记录 `schemaVersion`、源目录标识、`sourceDigest`（消费源文件相对路径的 SHA-256 摘要）、各类计数与文件清单；`sync.mjs` 依据上一份 manifest 清理已移除的旧 public 产物，并在覆盖非上次产物的既有文件前拒绝写入。
- **校验与测试**：`content:validate` 不写盘；单测覆盖配置/数据校验、确定性/摘要、public 映射清理、loader 导出与架构边界（除 `crosscutting/content/` 外禁止导入 `@/generated/content`）。`tests/fixtures/content/` 是 CI/单测最小夹具，不代表真实内容。
- **CI**：公共 `himi` 仓 CI 设置 `CONTENT_DIR=tests/fixtures/content`；真实内容由 `himi-content` workflow 调用本仓可复用 `.github/workflows/content-validate.yml`（只运行 `pnpm content:validate`，经 `THEME_REPO_TOKEN` 访问私有 himi）；发布构建在可访问真实 `himi-content` 的环境执行。

### 5.2 静态图片与静态端点（H2）

- **静态图片**：`scripts/images/build-static-images.mjs` 在 `dev` / `check` / `test` / `build` 前运行（`package.json`：content sync → images:build → 主命令），用 sharp 把内容仓物化后的 `public/assets/images/**` 预生成为多宽度 WebP/AVIF，写到 `public/media/images/**`（gitignored），URL 前缀 `/media/images/`；文件名带内容哈希，可长期缓存；同时写出 `src/generated/images/manifest.ts`（纯对象常量，不 import 其他模块）。档位：Banner 桌面 `[1280,1600,1920]`、移动 `[640,828,1080]`（AVIF q55 + WebP q68）；头像 `[128,256,384,512]`、音乐封面 `[64,128]`、文章封面 `[320,480,640]`；`og-cover` 跳过。
- **读取**：`shared/ui/media/static-images.ts` 导出 `toStaticImageKey`、`buildStaticImageSet`、`getStaticImageSet(src, widths?)`；Banner、头像、音乐封面、文章卡片封面从 manifest 取候选；未命中时回退原图 URL。运行时不调用 `/_image`（`getImage` 已移除）。
- **静态端点**：`shell-styles/[sheet].css.ts`、`widget-data/[name].json.ts`、`robots.txt.ts` 顶部 `export const prerender = true`；构建后位于 `dist/client/...`。页面路由仍为 SSR，不预渲染。
- **Nginx 分工**（模板 `../himi-deploy/deploy/frontend/nginx/conf.d/himi.conf.example`）：`/api/`、`/_astro/`、`/assets/`、`/content/`、`/favicon/`、`/media/`、`/shell-styles/`、`/widget-data/` 前缀直出；`/media/`、`/shell-styles/`、`/widget-data/`、`/_astro/` 长缓存；`/robots.txt`、`/favicon.svg`、`/favicon.ico`、`/site.webmanifest`、`/sitemap-*.xml` 静态；`/_image` 与公网 `/healthz` 直接 404；其余静态后缀 `try_files $uri =404`，不回退 Node。新增运行期 `.xml`/`.json`/`.txt` 路由须同步 Nginx 例外。
- **测试**：`tests/unit/static-images.test.ts` 覆盖 key 归一化、档位过滤、fallback、未命中返回 null、候选 URL 不含 `/_image`。

## 6. HTTP 客户端（`shared/infrastructure/http/client.ts`，基于 ky 2.3.0）

- `createHttpClient({ apiBaseUrl, apiMock, mockHandlers, fetchImpl, timeoutMs, retryLimit })` 返回 `{ request, get }`；内部用 `ky.create()`（`throwHttpErrors: true`，`timeout` 为单次尝试超时，`totalTimeout: false`）。
- **重试**：仅 `GET`/`HEAD` 自动重试（默认 `retryLimit: 2`）；重试条件为 `408/429/500/502/503/504` 与网络错误；超时不重试；`POST/PUT/PATCH/DELETE` 不重试；退避由 ky 计算。
- JSON 响应解析；`204` 返回 `undefined`；非 2xx（ky 抛 `HTTPError`）读取 ProblemDetails 并抛 `ApiError(kind="http", status, problem)`；网络错误 → `kind="network", status=502`；超时 → `kind="timeout", status=504`；成功但非 JSON → `kind="parse", status=502`。
- `expose` 恒为 `false`，message 只供服务端日志/排查；凭据/Cookie 由调用方显式传入，客户端不记录请求/响应内容。
- 资源级方法（如 `auth.me`、`auth.login`）在业务模块 adapter 中按契约添加；当前只有通用 `request/get`，契约 v0.2 骨架。
- 推荐结构：`domain/ports.ts` 定义端口（如 `AuthGateway`）→ application 由组合根注入 → `infrastructure/...` 用 `HttpClient` 实现并做 DTO/错误映射；application 单测用内存 fake。

## 7. 错误与日志

- `AppError`：统一错误基类（`code`/`status`/`expose`）；`ApiError` 继承之。
- `createLogger`：JSON 行日志 `{ time, level, message, meta? }`；调用方不得把 Cookie、令牌、密码、请求体原文传入 `meta`。
- 错误页只用固定 i18n 文案；不向浏览器输出内部地址、配置或堆栈。运维护航/限流/告警由 himi-api 与部署文档覆盖。

## 8. 安全基线（当前）

- 安全响应头由 middleware 统一附加；生产 `HOST` 必须回环；错误页 `noindex`、no-store；`/healthz` 为 no-store。
- 浏览器本地仅存 UI 偏好（主题、显示设置等）与必要 UI 状态，不存会话/敏感数据；无第三方分析脚本或运行时外部请求；字体、图标、图片全部本地化或构建期生成。
- 会话校验接入（模块 11）、CSRF、CSP、受保护路由 `noindex`、登录态 `Cache-Control: private, no-store` 属业务阶段待办。

## 9. 扩展指南：新增业务模块

1. **契约先行**：在 `../Himi接口契约.md` 对应资源章节写接口（方法、路径、字段、错误、权限），评审。
2. `src/shared/contracts/` 增加跨上下文接口签名与请求/响应 DTO 类型；仅模块内部使用的类型放 `domain/`、wire DTO 放 `infrastructure/`、ViewModel 放 `application/`。
3. 新建 `src/modules/<name>/`：
   - `domain/`：类型、纯校验/状态规则；需要外部能力或可替换边界时定义 `domain/ports.ts`；不为纯静态/纯函数模块造空端口；
   - `infrastructure/`：实现端口，调用外部 HTTP 时用共享 `HttpClient`，做 DTO ↔ 领域与错误映射；无外部能力可不建；
   - `application/`：用例服务 `service.ts`（工厂参数接收端口）、页面 `pages/*.astro`、可交互岛 `components/`；不导入 infrastructure；
   - `index.ts`：公开出口与装配工厂（有 infrastructure 时必需），只导出允许跨模块使用的类型/工厂，不深导出 adapter；工厂接收 `RuntimeDependencies` 子集，实例化端口并注入 application。
4. 在 `src/host/services.ts` 把模块服务加入 `Services`；在 `src/pages/` 加路由薄壳（只装配组件与调用 `Astro.locals.services`）；受保护路由登记到 `crosscutting/guards/guards.ts` 的 `ROUTE_GUARDS`（会话校验在模块 11 接入）。请求级数据显式传参，不放进进程级单例。
5. 新文案同时加入 `src/crosscutting/i18n/dictionaries/{zh-CN,en}.ts`。
6. 补 Vitest（校验、adapter、guards 等）并运行 `pnpm.cmd check`、`pnpm.cmd test`、`pnpm.cmd build`。
7. 同步文档与 `../Himi接口契约.md`/部署文档。

## 10. 明确的未实现边界（截至 2026-12-31）

- 文章真实列表/详情/分页、自定义 permalink（模块 7，依赖 `himi-api` 文章接口；当前 `/archive/` 只渲染空态，不造假数据）。
- 工具 CRUD/详情/搜索（模块 9；当前只读展示 himi-content 的静态配置与数据，支持浏览器端分类筛选）。
- 音乐播放器等是否由本地状态改为后端数据、内容搜索、RSS、分类/标签、评论等属业务阶段按 PRD 实现；当前仅保留外观与本地交互。
- 账号/认证/受保护路由（模块 11）：`ROUTE_GUARDS` 为空；中间件对命中规则暂一律 302 登录入口，且尚无 `/login` 页面。
- 管理端、RBAC 界面（模块 12/13）。
- 公共页面缓存策略（当前公开页 `no-cache`，错误页/`/healthz` no-store）；OpenResty 缓存在部署文档定稿。
- CSP、细粒度权限策略、限流、告警、Playwright 端到端（按需在业务模块加入）。
- `site.yaml` 引用的 favicon 内容仓缺失项沿用 himi 仓库自带 `/favicon.svg`；S3 开源治理（README/LICENSE、上游版权与第三方声明核对、贡献/安全流程、分支保护）尚未开始。

## 11. 决策记录（与现状相关的条目）

| 日期 | 决策 | 理由 |
| --- | --- | --- |
| 2026-12-31 | Astro 7.5.5 + `@astrojs/node` 11.2.3 standalone（`output: "server"`），不为页面启用预渲染；Node 26.13.0、pnpm 11.28.2、TS 6.0.3；依赖精确固定 | PRD ARCH-03 全站 SSR；Astro/TypeScript peerDependencies 与可复现构建 |
| 2026-12-31 | 出站 HTTP 统一用 ky 2.3.0，封装在共享 `HttpClient`；仅 GET/HEAD 自动重试；端口定义在 domain，application 构造注入，infrastructure 实现 | 依赖方向、可测试与可替换；静态检查锁定边界 |
| 2026-12-31 | 内容同步在构建前执行：配置白名单 6 文件、数据 TS 经 Node 类型剥离转 JSON、文档/资源物化到 `src/generated/content` 与 `public`，同时生成 `generated-user-config.ts` 与 manifest | 单一源、可校验、物化产物可重建 |
| 2026-12-31 | 公共内容页按 home/articles/tools/about 四模块划分；用户选方案 1 取消重定向：`/tools/` 唯一主入口，`/projects/`、`/skills/` 404；文章接口未建前只呈空态 | 不保留旧链接；不造假数据；技能锚点 `/about/#skills` |
| 2026-12-31 | 关于页 Markdown 由服务端 `markdown-it` 渲染（`html:false`、相对图片改写、懒加载、外链安全属性），仅服务端使用 | 不引入客户端依赖、可测试、防内容注入 |
| 2026-12-31 | H2 静态图片改为构建期 sharp 预生成 WebP/AVIF 到 `public/media/images/**` + manifest；页面不用 `getImage`/`/_image`；`shell-styles`、`widget-data`、`robots.txt` 预渲染；Nginx 补静态直出并屏蔽 `/_image` 与公网 `/healthz` | 去掉运行期按请求优化成本；静态由 Nginx 缓存，Node 专注 SSR |
| 2026-12-31 | S2 PR-A～G2：构建源码移到 `build/integration`、样式/令牌到 `styles/app`、运行时到 `crosscutting/{site,theme}`、共享壳层与脚本到 `shared/ui`、页面组合到 `modules/*/application/pages`、关于页端口化；最终删除旧主题全部代码与兼容层 | 用户要求最大保留旧站外观，同时全部归入新分层；架构测试以终态不变量锁定，不保留双架构 |
| 2026-12-31 | H1：首页改为新分层 HomePage（HomeGateway 端口）；H2 工具页新分层（ToolCatalog.svelte）；H3：删除旧主题/兼容目录、旧 Markdown 插件、`scripts/theme/`，静态图片源改为 `public/assets/images/**`，样式目录 `styles/theme` → `styles/app`，child 构建集成仅保留 index/fonts/icons 四文件；所有四个公开页按 locale 渲染 | S2 收尾；旧主题文件与构建路径全部退出，文档与测试改为终态断言 |
| 2026-12-31 | 保留架构顶部目标目录与 DDD 规则；单测以终态断言替代只减不增白名单 | 旧代码已删除，后续唯一方向是向前开发；禁止重新引入旧路径 |
