# himi

Himi 个人站点的前端项目：全站 SSR（Astro 7 + Svelte 5 + TypeScript strict + Tailwind CSS 4；服务端请求经 ky 2.3 封装的共享 HTTP 客户端）。所有页面在请求时由 Node 服务端渲染；Node 作为 BFF 调用 `himi-api`；静态内容来自 `himi-content`（第 3 部分接入）。

> **状态（2026-12-31）**：基础设施阶段第 2 部分已完成——新仓与骨架已建立（全站 SSR 基线、组合根、中间件、HTTP 客户端骨架、i18n `zh-CN`/`en`、Vitest、CI）。业务页面与业务模块尚未开发；内容同步（第 3 部分）与前端服务器部署验收（第 4 部分）随后进行。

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
  styles/global.css         Tailwind 4 + 设计令牌
tests/unit/                 Vitest 单元测试
docs/                       架构与开发文档
```

依赖规则、请求生命周期与扩展方式见 [docs/architecture.md](docs/architecture.md)。

## 文档

- 仓内：[docs/architecture.md](docs/architecture.md)、[docs/development.md](docs/development.md)、[DESIGN.md](DESIGN.md)、[AGENTS.md](AGENTS.md)
- 工作区基线（上级目录）：`Himi产品需求分析.md`（v2.0）、`Himi基础设施交接.md`、`Himi接口契约.md`（v0.2）、`基础设施搭建范式.md`

## 许可

[MIT](LICENSE) © 2026 Himi233
