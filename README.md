# himi

Himi 个人站点的前端项目：全站 SSR（Astro 7 + Svelte 5 + TypeScript strict + Tailwind CSS 4；服务端请求经 ky 2.3 封装的共享 HTTP 客户端）。所有页面在请求时由 Node 服务端渲染；Node 作为 BFF 调用 `himi-api`；静态内容由 `himi-content` 经同步脚本物化后进入构建（不手改物化产物）。

> **状态（2026-12-31）**：基础设施阶段第 2 部分已完成（新仓与骨架：全站 SSR 基线、组合根、中间件、HTTP 客户端骨架、i18n `zh-CN`/`en`、Vitest、CI）；第 3 部分内容/资产迁移已完成——`himi-content` 的配置、数据、文档与图片/音频经同步链路接入（`src/generated/content` + `public`）。业务页面与业务模块尚未开发；前端服务器部署验收（第 4 部分）随后进行。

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
pnpm.cmd lint         # biome check
pnpm.cmd format       # biome format --write .
```

- `.env.example` 列出运行时环境变量；复制为 `.env` 后按需修改（`.env` 不入库）。
- 生产环境强制 `HOST=127.0.0.1`（只监听回环，由 OpenResty 反代）；默认 `PORT=4321`。
- 不要直接访问线上接口；本地验证优先用回环地址。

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
- CI 公共仓库无法拉取私有内容仓，故 CI 与单测使用 `tests/fixtures/content/` 最小夹具（`CONTENT_DIR=tests/fixtures/content`）；真实内容由 `himi-content` 的校验 workflow 调用本仓可复用 `content-validate.yml`，发布构建在本机/发布环境用真实 `himi-content` 执行。详见 [docs/architecture.md](docs/architecture.md) §5。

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
  modules/system/           骨架期占位模块（首页占位数据、/healthz）
  shared/ui/                跨模块通用 UI（BaseLayout）
  shared/infrastructure/    共享基础设施（基于 ky 的 HTTP 客户端，唯一允许 import ky 的目录）
  shared/contracts/         共享契约（ProblemDetails、分页、健康检查响应）
  crosscutting/             config / i18n / logger / error / guards / http headers
  crosscutting/content/     内容读取层：生成 JSON 的类型化入口、manifest 与资源 URL 解析
  generated/content/        物化产物（gitignored，只由 content:sync 生成）
  styles/global.css         Tailwind 4 + 设计令牌
scripts/content/            内容同步：pipeline.mjs（校验/构建产物）与 sync.mjs（CLI）
tests/unit/                 Vitest 单元测试
  fixtures/content/         CI/单测用最小内容夹具（非真实内容）
docs/                       架构与开发文档
```

依赖规则、请求生命周期与扩展方式见 [docs/architecture.md](docs/architecture.md)。

## 文档

- 仓内：[docs/architecture.md](docs/architecture.md)、[docs/development.md](docs/development.md)、[docs/legacy-routes.md](docs/legacy-routes.md)、[DESIGN.md](DESIGN.md)、[AGENTS.md](AGENTS.md)
- 工作区基线（上级目录）：`Himi产品需求分析.md`（v2.0）、`Himi基础设施交接.md`、`Himi接口契约.md`（v0.2）、`基础设施搭建范式.md`

## 许可

[MIT](LICENSE) © 2026 Himi233
