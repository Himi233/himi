# 开发指南

## 环境准备（Windows）

```powershell
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
node --version      # v26.13.0
pnpm.cmd --version  # 11.28.2
Set-Location ~/Projects/himi
pnpm.cmd install
```

- 默认 PATH 中的 `node` 可能是 v22；不切换会导致 `engines` / Astro 7 运行问题。
- GitHub 推送/API 访问使用代理 `http://127.0.0.1:7900`（`git -c http.proxy=http://127.0.0.1:7900 push ...`）；本机直连 GitHub 不稳定。

## 脚本

| 命令 | 作用 |
| --- | --- |
| `pnpm.cmd dev` | Astro 开发服务器（默认 `http://127.0.0.1:4321`） |
| `pnpm.cmd check` | `astro check` + `biome check .` |
| `pnpm.cmd test` | Vitest 单测（`tests/**/*.test.ts`，不启动网络） |
| `pnpm.cmd build` | 全站 SSR 构建：`dist/client` + `dist/server` |
| `pnpm.cmd start` | 以 `.env`（若存在）启动 `dist/server/entry.mjs` |
| `pnpm.cmd lint` / `format` | Biome 检查 / 格式化 |

## 本地跑起生产构建

```powershell
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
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

## 分层与目录

见 `docs/architecture.md` §2–§3 与 `src/modules/README.md`。要点：

- `src/pages` 只做薄壳；页面内容放模块 `application/components`（Svelte 岛）或页面片段；
- 只有基础设施层发外部 HTTP；浏览器只与本站同源交互；
- 模块出站端口定义在 `domain`，`application` 通过注入的端口调用，`infrastructure` 用共享 `HttpClient`（ky）实现；业务层不得直接 `import "ky"` 或调用 `fetch`；
- 跨模块经 `shared/contracts` 或模块 `index.ts`；
- 不手改 `dist/`、`.astro/`。

## i18n

- 文案 key 在 `src/crosscutting/i18n/index.ts` 中由 `zh-CN` 字典推导类型；`en` 必须覆盖同一组 key（`satisfies` 在类型检查时约束）。
- 新增 key 时同时改 `src/crosscutting/i18n/dictionaries/zh-CN.ts` 与 `en.ts`，并使用 `translate(locale, key)` / `translator(locale)`。
- 当前语言由 middleware 从 `Accept-Language` 解析（`zh*` → `zh-CN`，`en*` → `en`，缺省 `zh-CN`），放入 `Astro.locals.locale`。

## 测试

- `tests/unit/`：vitest，覆盖 config、i18n、guards、HTTP 客户端（ky：成功/ProblemDetails/GET 重试与 POST 不重试/网络/超时/204/非法 JSON/mock）与架构边界静态检查（`architecture.test.ts`，含 ky 仅允许在 `shared/infrastructure/http/`）。
- 运行：`pnpm.cmd test`。HTTP 测试一律注入 `fetchImpl`（经 ky 的 `fetch` 选项），禁止访问真实网络。
- Playwright 暂未安装；在需要浏览器交互的业务模块按需接入。

## 新增模块（速查）

1. 先改 `../Himi接口契约.md`；
2. `src/modules/<name>/{domain,infrastructure,application,index.ts}`；
3. `src/pages/<route>.astro` 薄壳；
4. 需要守卫的路由登记 `src/crosscutting/guards/guards.ts` 的 `ROUTE_GUARDS`；
5. 两个语言字典同步 key；
6. 补测试 + `pnpm.cmd check && pnpm.cmd test && pnpm.cmd build`；
7. 同步文档。

## CI

`.github/workflows/ci.yml` 在 `push main`、`pull_request → main`、`workflow_dispatch` 运行：`pnpm install --frozen-lockfile` → `pnpm check` → `pnpm test` → `pnpm build`（Node 26.13.0，ubuntu-24.04）。**只校验，不部署**。

## 常见问题

- **`astro: command not found` / 版本不符**：确认已执行 `pnpm.cmd install` 且 PATH 中 node 为 26.13.0。
- **`loadConfig` 报 `CONFIG_INVALID`**：检查 `PORT` 为 1–65535 整数、`HIMI_API_BASE_URL` 为 http(s) URL、`NODE_ENV=production` 时 `HOST=127.0.0.1`、`HIMI_API_MOCK` 为布尔字样。
- **端口 4321 被占用**：先确认占用进程；不要直接对公网开放其他端口。
- **依赖 peer 冲突**：Astro 7.5.x 要求 `@astrojs/node@^11.5.0` 对应的 11.2.x；TypeScript 保持 6.0.3（不要升级 7.x，`@astrojs/svelte` / `@astrojs/check` 的 peer 尚不支持）。
