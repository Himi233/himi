# 开发指南

## 环境准备（Windows）

```powershell
$env:Path = 'D:\Tools\NVM\nodejs;' + $env:Path
node --version      # v26.13.0
pnpm.cmd --version  # 11.28.2
Set-Location D:\Projects\Develop\himi
pnpm.cmd install
```

- 默认 PATH 中的 `node` 可能是 v22；不切换会导致 engines / Astro 7 运行问题。
- GitHub 推送/API 需经本地代理 `http://127.0.0.1:7900`；本机直连不稳定。Token 不写入仓库、日志或文档。
- 提交前用 `git status --short` 与 `git diff --check` 复核；`.gitattributes` 约定 LF，避免 CRLF 噪声。

## 脚本

| 命令 | 作用 |
| --- | --- |
| `pnpm.cmd dev` | Astro 开发服务器（默认 `http://127.0.0.1:4321`，自动同步内容与构建图片） |
| `pnpm.cmd check` | `astro check` + `biome check .`（自动同步内容与构建图片） |
| `pnpm.cmd test` | Vitest 单测（自动同步内容与构建图片；不访问网络） |
| `pnpm.cmd build` | 全站 SSR 构建：`dist/client` + `dist/server`（自动同步内容与构建图片；末尾字体检查） |
| `pnpm.cmd start` | 以 `.env`（若存在）启动已构建的 `dist/server/entry.mjs`（不重新同步） |
| `pnpm.cmd content:sync` / `content:validate` / `content:check` | 手动同步 / 只校验 / 比对物化产物（后两者不写盘） |
| `pnpm.cmd images:build` | sharp 将 `public/assets/images/**` 预生成为多宽度 WebP/AVIF（`public/media/images/**`）并写 `manifest.ts` |
| `pnpm.cmd fonts:check` | 字体 woff2 与预算检查（build 自动执行） |
| `pnpm.cmd lint` / `format` | Biome 检查 / 格式化 |

> `dev`/`check`/`test`/`build` 前依次自动执行 `content:sync` 与 `images:build`；`start` 直接启动已构建产物，需先完成 `build`。物化产物与图片生成物均 gitignored，不手改。

## 本地跑起生产构建

```powershell
$env:Path = 'D:\Tools\NVM\nodejs;' + $env:Path
pnpm.cmd build
$env:HOST = '127.0.0.1'
$env:PORT = '4321'
node .\dist\server\entry.mjs
# 另开终端：
curl.exe -s -o NUL -w 'home=%{http_code}\n' http://127.0.0.1:4321/
curl.exe -s http://127.0.0.1:4321/healthz/
curl.exe -s -o NUL -w 'tools=%{http_code}\n' http://127.0.0.1:4321/tools/
curl.exe -s -o NUL -w 'old_projects=%{http_code}\n' http://127.0.0.1:4321/projects/
```

> PowerShell 5.1 下用 `curl.exe`，避免 `curl` 别名指向 `Invoke-WebRequest`。

## 环境变量

见 `.env.example` 与 `docs/architecture.md` §5；`.env` 不入库。测试不依赖真实 `.env` 与网络（HTTP 客户端测试注入 `fetchImpl` / mock handler）。

## 内容同步

- 内容源：`himi-content`（默认 `../himi-content`，可用 `CONTENT_DIR` 覆盖）。`dev`/`build`/`check`/`test` 前自动执行 `content:sync`；`start` 不重新同步。
- 只校验不写盘：`pnpm.cmd content:validate`；比对产物是否与内容源一致（不写盘）：`pnpm.cmd content:check`。
- 物化产物（不手改）：`src/generated/content/{config,data/*.json,documents.json,manifest.json}` 与 `src/crosscutting/site/generated-user-config.ts`；静态资源：`assets/**` → `public/assets/**`，`content/` 非 Markdown → `public/content/**`，`public/**` 原样进入 `public/**`。
- 配置只接受 `config/{site,profile,projects,skills,music}.yaml` 与 `config/footer.html`；未知键、未知配置文件、类型错误、分类缺失或重名会让同步失败。
- 数据 `data/*.ts` 由 Node 26 类型剥离加载并转 JSON；文档 `content/**/*.md` → `documents.json`（`content/spec/about.md` 必需）。
- CI 用夹具 `tests/fixtures/content`（`CONTENT_DIR=tests/fixtures/content`）；真实内容由 `himi-content` 调用本仓可复用 `.github/workflows/content-validate.yml` 校验；发布构建需使用真实 `himi-content`。
- 映射、校验规则、manifest 与 favicon 缺口说明见 `docs/architecture.md` §5.1。

## 静态图片与静态端点

- `pnpm.cmd images:build`（`scripts/images/build-static-images.mjs`）用 sharp 在构建期从 `public/assets/images/**` 生成多宽度 WebP/AVIF 到 `public/media/images/**`（gitignored，URL `/media/images/...`，文件名带内容哈希），并写出 `src/generated/images/manifest.ts`（gitignored，不手改）。档位与策略见脚本 `sourceProfiles`；`og-cover` 跳过。
- 页面经 `src/shared/ui/media/static-images.ts` 的 `getStaticImageSet(src, widths)` 取候选；未命中回退原图 URL。不使用 `getImage`，也不生成 `/_image` 链接。新增图片源或档位要同步脚本、页面 widths、`tests/unit/static-images.test.ts` 与 `docs/architecture.md` §5.2。
- `shell-styles/[sheet].css.ts`、`widget-data/[name].json.ts`、`robots.txt.ts` 均 `prerender = true`：构建后位于 `dist/client/`；页面路由仍全部 SSR，不要把 `prerender` 推广到页面。
- 本地验证：`pnpm.cmd build` 后启动 `node dist/server/entry.mjs`，HTML 中不应出现 `/_image` 图片链接而应有 `/media/images/`；`/robots.txt`、`/shell-styles/<hash>.css`、`/widget-data/calendar.json` 返回 200。Nginx 模板见 `../himi-deploy/deploy/frontend/nginx/conf.d/himi.conf.example`。

## 公共内容页与主题终态（S2）

- 路由：`/`（首页）、`/archive/`（文章空态）、`/tools/`（工具页唯一主入口）、`/about/`（关于页 + `#skills` 锚点）、`/healthz/`；`/projects/` 与 `/skills/` 返回 404，不设重定向。`/tools/` 页面名称“工具”；标题与计数来自两份语言字典。
- `src/pages/{index,archive,tools,about}.astro` 是薄壳，分别渲染 `modules/<name>/application/pages/{HomePage,ArticlesPage,ToolsPage,AboutPage}.astro`。四个模块均已是新分层：首页经 `HomeGateway` 取得站点资料/横幅，工具页由端口服务产出 ViewModel 后交给 `ToolCatalog.svelte`，关于页经 `AboutGateway` 读取内容并以 `markdown-it` 服务端渲染（统一标题 slug/anchor，`html:false`），文章页在 `himi-api` 未接入前只呈空态。
- 外壳唯一实现：`shared/ui/layouts/AppLayout.astro` 与 `shared/ui/{organisms,scripts,media}`；侧栏、音乐栏、搜索、显示设置、右键菜单、横幅、分类栏、浮动控件、主题切换与 Swup 外壳保留旧站交互但源码全部在新分层。旧 `src/components/`、`src/layouts/`、`src/styles/theme/`、`scripts/theme/`、旧配置与兼容 shim 已删除；不得重建。
- 导航统一来自 `crosscutting/site/navigation.ts`（首页/文章/工具/关于），站点配置运行时在 `crosscutting/site/`（含物化的 `generated-user-config.ts`），主题运行时在 `crosscutting/theme/`，样式在 `styles/global.css` + `styles/app/**`。
- 语言：全站公开页与共享壳层按 `Astro.locals.locale`（`Accept-Language`，支持 `zh-CN`/`en`）渲染。文案 key 在 `src/crosscutting/i18n/dictionaries/zh-CN.ts` 与 `en.ts`；新增/修改 key 必须同时补齐两种语言，使用 `translate(locale, key)` 或 `translator(locale)`；不要再造第二套 i18n 入口或散落硬编码。
- 数据来源：`himi-content` 仍是唯一内容源；文章在 `himi-api` 接口未建前只呈空态，不接旧静态文章、不造假数据。

## 分层与目录

见 `docs/architecture.md` §2–§3 与 `src/modules/README.md`。要点：

- `src/` 顶层固定为 `assets/`（仅 fonts 入仓）、`crosscutting/`、`generated/`、`host/`、`modules/`、`pages/`、`shared/`、`styles/`，根文件仅 `env.d.ts`、`middleware.ts`；由终态架构断言锁定，新增顶层目录或别名须先改文档与测试。
- `pages` 只做薄壳；页面组合放 `modules/<name>/application/pages/`，交互岛放 `application/components/`；`shared/ui` 是通用 UI/共享壳层，不得引用基础设施、host 或 modules。
- 只有基础设施层发外部 HTTP；浏览器只与本站同源交互；只有 `shared/infrastructure/http/` 可以 `import "ky"`。
- 依赖倒置：仅当模块需要外部能力或可替换数据边界时在 `domain/ports.ts` 定义端口；`application` 工厂通过构造参数接收端口并返回用例服务，`infrastructure` 实现端口并做 DTO↔领域模型映射（HTTP adapter 用共享 `HttpClient`）；有 `infrastructure/` 的模块必须提供 `domain/ports.ts` 与公开装配入口 `index.ts`，由 `host` 组合根（`host/runtime.ts` 的 `RuntimeDependencies`）调用工厂并注入实现；纯规则模块不强制造空端口。业务层不得依赖 infrastructure 或调用 `fetch`。服务端请求级 DI 使用组合根与显式参数，不使用 Svelte `setContext`/`getContext`；请求数据不进进程级单例。
- 跨模块经 `shared/contracts` 或模块 `index.ts`；`contracts` 自包含；`src/**` 不得依赖 `build/**`。
- 不手改 `dist/`、`.astro/`。

## 测试

- `tests/unit/`：Vitest，覆盖 config、i18n、guards、HTTP 客户端（ky：成功/ProblemDetails/GET 重试与 POST 不重试/网络/超时/204/非法 JSON/mock）、架构终态边界（顶层目录/根文件、旧目录与旧别名缺席、ky 唯一入口、端口/工厂要求、application/domain 依赖方向、contracts 自包含、共享 UI 边界、四页使用 AppLayout、Icon 单一实现、`src` 不依赖 `build`）、内容同步、静态图片、Markdown、页面模块（home/articles/tools/about 的端口注入与 locale）与壳层脚本；当前 15 个文件 80 项测试。
- 运行：`pnpm.cmd test`。HTTP 测试注入 `fetchImpl` / mock handler，禁止访问真实网络；不删减或弱化既有断言。
- 字体：`pnpm.cmd fonts:check` 在 build 末尾自动执行，扫描 `dist` 下 `.html/.css/.mjs/.js` 的 `url(...)` 字体引用并在 `dist/client` 解析（纯 SSR 的 `@font-face` 内联在 server chunk），校验 woff2 与预算（6144 KB）；H3 收尾构建 4 个 woff2 约 221.6 KB（随页面文本变化）。
- S2 收尾验证（2026-12-31，终态删除旧主题之后）：`pnpm.cmd check` 退出 0（Astro 0 errors / 0 warnings / 1 hint；Biome 0 errors、25 warnings、1 info，均为既有警告）；`pnpm.cmd test` 退出 0（15 文件 80 项）；`pnpm.cmd build` 退出 0。静态路由预渲染的 `robots.txt`、`shell-styles`、`widget-data` 均成功生成。
- 外观验收使用缓存中的 playwright-core + Edge headless（不进入项目依赖）；历史截图与记录在 artifacts `20261231-Himi样式还原/screenshots`、`20261231-HimiS2页面重写`、`20261231-HimiS2终态收尾`。快照比对应在同等待时序下重复确认，区分结构与动画时序噪声。

## 新增模块（速查）

1. 先改 `../Himi接口契约.md`；
2. 新建 `src/modules/<name>/{domain,application,index.ts}`；有外部能力或可替换数据边界时加 `domain/ports.ts` 与 `infrastructure/`（存在 `infrastructure/` 时这两者必需）；无外部能力的模块不造空端口；
3. 在 `src/host/services.ts` 通过模块 `index.ts` 工厂装配并加入 `Services`；请求级数据（Cookie、locale、requestId）显式传参，不放进程单例；
4. `src/pages/<route>.astro` 薄壳只读 `Astro.locals.services` 与调用模块 application，不自行创建 adapter；
5. 需要守卫的路由登记 `src/crosscutting/guards/guards.ts` 的 `ROUTE_GUARDS`（会话校验在模块 11 接入）；
6. 两份语言字典同步 key；
7. 补测试并运行 `pnpm.cmd check && pnpm.cmd test && pnpm.cmd build`；
8. 同步文档与接口契约/部署文档。

## CI

`.github/workflows/ci.yml` 在 `push main`、`pull_request → main`、`workflow_dispatch` 运行：`pnpm install --frozen-lockfile` → `pnpm check` → `pnpm test` → `pnpm build`（Node 26.13.0，ubuntu-24.04），`CONTENT_DIR=tests/fixtures/content`。**只校验，不部署**。`.github/workflows/content-validate.yml` 是供 `himi-content` 的 `workflow_call` 可复用校验流程（只运行 `pnpm content:validate`）。

## 常见问题

- **`astro: command not found` / 版本不符**：确认 PATH 中 node 为 26.13.0，已执行 `pnpm.cmd install`。
- **`loadConfig` 报 `CONFIG_INVALID`**：检查 `PORT` 为 1–65535 整数、`HIMI_API_BASE_URL` 为 http(s) URL、`NODE_ENV=production` 时 `HOST=127.0.0.1`、`HIMI_API_MOCK` 为布尔字样。
- **端口 4321 被占用**：先确认占用进程；不要直接对公网开放其他端口。
- **依赖 peer 冲突**：TypeScript 保持 6.0.3（不要升级 7.x）；依赖版本精确固定。
- **旧页面 404**：`/projects/` 与 `/skills/` 按设计不提供路由；工具页唯一入口是 `/tools/`，技能在 `/about/#skills`。
