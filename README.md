# himi

Himi 个人站点的前端项目：全站 SSR（Astro 7 + Svelte 5 + TypeScript strict + Tailwind CSS 4；服务端请求经 ky 2.3 封装的共享 HTTP 客户端）。所有页面在请求时由 Node 服务端渲染；Node 作为 BFF 调用 `himi-api`；静态内容由 `himi-content` 经同步脚本物化后进入构建（不手改物化产物）。

> **状态（2026-12-31，图片热修 H 与 S1 治理完成）**：基础设施第 2/3/3B/4 部分、S0 外观还原与图片热修（H）已完成并上线——线上 `current` → release `20261231030914`（`main` `02ff8ce`；Node 容器 `web-ssr` 监听 `127.0.0.1:4321`，OpenResty 页面反代 + 静态直出；镜像已含 `client/` 供 Astro `/_image/` 自取源图，Nginx 直出 `/favicon/` 与 `/site.webmanifest`）。本版为“最大程度还原旧站外观”的过渡态：恢复旧 `himi-web` 的主题外壳/组件/样式/音乐栏/Swup 与主题切换；对外路由为首页 `/`、文章 `/archive/`（空态）、工具 `/tools/`（唯一主入口）、关于 `/about/`（`#skills`）与 `/healthz`；`/projects/` 与 `/skills/` **不提供（404）**，不设重定向。旧主题 i18n 由站点配置（zh_CN）决定，运行时 `en` 切换尚未恢复（S2 重写时处理）。新分层模块 `home/articles/tools/about` 仍保留，待 S2 重写进新分层后删除旧主题代码。文章主数据源为 `himi-api`，接口未建前只呈空态。
>
> **治理（S1，2026-12-31）**：`Himi233/himi` 已转私有；`himi-content`、`himi-api`、`himi-deploy` 的 `infra/himi-v2` 已合并 main（`ade9356` / `47098de` / `2251bda`）；旧 `himi-web` 静态部署已清理并归档（服务器备份 `himi-web-static-releases-20261231.tar.gz`）。GitHub 免费账户的个人私有仓不支持分支保护/Rulesets（API 403），`main` 保护暂无法启用，继续以人工流程执行 PR + CI；待维护者在“升级 GitHub Pro / 改为公开 / 维持私有+手工约束”之间决定。S2（旧主题重写进新分层）、S3（开源治理）尚未开始。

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
| `/about/` | 关于页：渲染 `content/spec/about.md` + 技能数据（`#skills` 锚点） |
| `/skills/` | 不提供（404；技能清单固定在 `/about/#skills`） |
| `/healthz` | Node 健康检查 JSON |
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

- 为最大程度保留旧站外观，本分支从 `himi-web`（MIT，上游 Shirone）恢复了旧主题源码（`src/components`、`src/config`、`src/constants`、`src/integration`、`src/layouts`、`src/plugins`、`src/types`、`src/utils` 及旧 `src/styles/*`），并恢复音乐栏、Swup 外壳与主题切换；旧主题目录已从 Biome 检查中排除。旧主题 i18n 运行时已收口到 `src/crosscutting/i18n/legacy/`（仅 en/zh_CN，过渡期）；旧主题设计令牌在 `src/crosscutting/styles/tokens.styl`。
- `scripts/theme/sync.mjs` 在 `dev`/`build`/`check`/`test` 前物化旧主题依赖的内容：`src/content`、`src/data`、`src/user/user-config.ts`、`src/assets/images`、`src/config/FooterConfig.html`（这些目录/文件不手改；`src/assets/fonts/` 入仓）。
- 新分层代码（`modules/*`、`shared/*`、`crosscutting/*`）仍保留，待 S2 将主题重写进新分层后替换；旧主题目录为过渡态。
- 已知限制：旧主题 i18n 由站点配置（当前 zh_CN）决定，运行时 `en` 切换尚未恢复；恢复的旧主题源码的许可与第三方声明需随重写补齐。

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Node 监听地址；生产只允许回环 |
| `PORT` | `4321` | Node 监听端口 |
| `HIMI_API_BASE_URL` | `http://127.0.0.1:8080` | `himi-api` 基址（内部网络）；服务端读取 |
| `HIMI_API_MOCK` | `false` | 开启 API mock（仅开发/测试，不发网络请求） |
| `NODE_ENV` | `development` | 设为 `production` 时启用生产校验与日志级别 |

## 目录

```text
src/
  pages/                    Astro 路由（控制层薄壳）
  middleware.ts             请求入口横切
  host/                     组合根（配置与运行时服务装配）
  modules/                  公共内容模块 home / articles / tools / about；system（/healthz）
  shared/ui/                通用 UI（BaseLayout、SiteLayout、atoms/Icon、molecules/ThemeToggle）
  shared/infrastructure/    共享基础设施（基于 ky 的 HTTP 客户端，唯一允许 import ky 的目录）
  shared/contracts/         共享契约（ProblemDetails、分页、健康检查响应）
  crosscutting/             config / i18n / logger / error / guards / http headers
  crosscutting/content/     内容读取层：生成 JSON 类型化入口、manifest、资源 URL 解析、服务端 Markdown 渲染（markdown-it）
  generated/content/        物化产物（gitignored，只由 content:sync 生成）
  styles/global.css         Tailwind 4 + 设计令牌
scripts/content/            内容同步：pipeline.mjs（校验/构建产物）与 sync.mjs（CLI）
tests/unit/                 Vitest 单元测试
  fixtures/content/         CI/单测用最小内容夹具（非真实内容）
docs/                       架构与开发文档
```

说明：`src/components`、`src/config`、`src/constants`、`src/integration`、`src/layouts`、`src/plugins`、`src/types`、`src/utils` 与部分 `src/styles/*`、`src/content.config.ts`、`src/env-legacy.d.ts`、`src/global.d.ts`、`public/favicon/`、`public/site.webmanifest` 为 restore-theme 从旧 `himi-web` 恢复的过渡代码；旧主题 i18n 运行时在 `src/crosscutting/i18n/legacy/`、设计令牌在 `src/crosscutting/styles/tokens.styl`（同样为过渡存量）；`scripts/theme/sync.mjs` 负责物化；`src/assets/fonts/Yozai-Medium.ttf` 入仓。依赖规则、请求生命周期与扩展方式见 [docs/architecture.md](docs/architecture.md)。

> **S2 过渡约束（2026-12-31 起）**：旧主题目录是只减不增的存量——`modules/`、`shared/`、`crosscutting/`、`host/` 禁止引用旧主题，`pages/` 的旧主题引用只允许 `tests/unit/architecture.test.ts` 的 `LEGACY_PAGE_ALLOWLIST` 条目（迁完即删）；`@iconify/svelte` 别名与 `shared/ui/atoms/Icon.astro` 统一到唯一实现 `src/shared/ui/atoms/Icon.svelte`，旧 `components/atoms/display/Icon.svelte` 仅为包装。

## 文档

- 仓内：[docs/architecture.md](docs/architecture.md)、[docs/development.md](docs/development.md)、[docs/legacy-routes.md](docs/legacy-routes.md)、[DESIGN.md](DESIGN.md)、[AGENTS.md](AGENTS.md)
- 工作区基线（上级目录）：`Himi产品需求分析.md`（v2.0）、`Himi基础设施交接.md`、`Himi接口契约.md`（v0.2）、`基础设施搭建范式.md`

## 许可

[MIT](LICENSE) © 2026 Himi233

> 注：`restore-theme` 过渡态恢复了来自 `himi-web`（LyraVoid/Shirone，MIT）的旧主题源码，其上游版权与第三方声明需随重写/开源前补齐（见 `../himi-web/LICENSE`、`NOTICE.md`、`THIRD_PARTY_NOTICES.md`）。
