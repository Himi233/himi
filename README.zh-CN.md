# Himi

[![CI](https://github.com/Himi233/himi/actions/workflows/ci.yml/badge.svg)](https://github.com/Himi233/himi/actions/workflows/ci.yml)
[English](README.md)

Himi 是个人网站的前端：所有公开页面均由 Astro 在服务端渲染，交互部分使用 Svelte 岛，Node 服务充当前端与独立 `himi-api` 后端之间的 BFF。内容与图片在运行前完成校验和物化。

## 特点

- **全站 SSR** — `output: "server"` + `@astrojs/node` standalone 适配器，页面不做预渲染。
- **明确边界** — 页面只是薄壳；每个用例一个文件并依赖应用端口，本地实现位于基础设施层，host 在启动时装配一次；只有共享 HTTP 目录引用 `ky`。
- **共享壳层** — 导航、横幅、侧栏、音乐控制、搜索、显示设置、图片灯箱与 Swup 切换只保留一套 UI 实现。
- **资源本地化** — 内容、字体、图标在构建期打包或生成，不加载第三方统计、字体或图标 CDN。
- **双语** — 界面文案与内容页根据请求的 `Accept-Language` 渲染为 `zh-CN` 或 `en`。
- **可校验的流水线** — 依赖版本精确固定；CI 检查 Astro、TypeScript、Biome、Vitest 与生产构建，并运行文档卫生检查。

## 技术栈

Astro 7 · Svelte 5 · TypeScript 6（strict）· Tailwind CSS 4 · `ky` 2 · `markdown-it` · `sharp` · Vitest · Biome

## 环境要求

- Node.js **≥ 26.13.0**（CI 使用 26.13.0）
- pnpm **11.28.2**

## 快速开始

```bash
git clone https://github.com/Himi233/himi.git
cd himi
pnpm install

# 使用最小测试内容夹具（POSIX shell）
CONTENT_DIR=tests/fixtures/content pnpm dev

# Windows PowerShell
$env:CONTENT_DIR = "tests/fixtures/content"
pnpm dev
```

开发服务器监听 `http://127.0.0.1:4321`。复制 `.env.example` 为 `.env` 可覆盖运行时设置。不设置 `CONTENT_DIR` 时，同步脚本默认读取同级目录 `../himi-content`；任何遵循同一布局的目录都可以。详见[内容与图片](#内容与图片)。

## 常用脚本

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 同步内容、生成图片并启动 Astro 开发服务器 |
| `pnpm check` | 准备生成输入，运行 `astro check` 与 `biome check .` |
| `pnpm test` | 运行 Vitest 单测（不访问网络） |
| `pnpm build` | 产出 `dist/client/` 与 `dist/server/`，随后检查字体产物 |
| `pnpm start` | 启动构建后的 SSR 服务（`dist/server/entry.mjs`），存在 `.env` 时加载 |
| `pnpm content:sync` | 校验并物化内容目录 |
| `pnpm content:validate` | 只校验内容，不写入文件 |
| `pnpm content:check` | 校验并比对生成内容与源是否一致，不一致时失败 |
| `pnpm images:build` | 生成多宽度 WebP/AVIF 与图片 manifest |
| `pnpm fonts:check` | 校验发布的 WOFF2 与字体预算 |
| `pnpm docs:check` | 检查仓库文本是否包含机器路径或凭据 |
| `pnpm lint` / `pnpm format` | Biome 检查 / 格式化 |

生成的内容、图片、构建产物与 `.env` 不入库。不要手改物化文件。

## 路由

| 路由 | 说明 |
| --- | --- |
| `/` | 首页：横幅、站长简介与最新文章区（文章接口接入前为空态） |
| `/archive/` | 文章归档（空态；文章列表接口尚未实现） |
| `/tools/` | 工具目录，读取 `projects` 内容配置，浏览器端支持分类筛选 |
| `/about/` | 服务端渲染的 Markdown 页面，技能区锚点 `/about/#skills` |
| `/healthz/` | JSON 健康检查 |
| `/robots.txt` | 构建期预渲染 |
| `/sitemap-index.xml`、`/sitemap-0.xml` | 构建期生成 |
| `/shell-styles/<sheet>.css`、`/widget-data/<name>.json` | 预渲染的壳层静态资源 |
| `/media/images/**` | 构建期生成的多尺寸图片 |

`/projects/` 与 `/skills/` 有意不设路由（404）。账号、管理、文章详情与管理页面暂未在本前端实现。

## 配置

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Node 监听地址；生产环境必须为 `127.0.0.1`。 |
| `PORT` | `4321` | Node 监听端口（1–65535）。 |
| `HIMI_API_BASE_URL` | `http://127.0.0.1:8080` | 上游 `himi-api` 的基础地址，仅在服务端使用。 |
| `HIMI_API_MOCK` | `false` | 为 `true` 时使用内存 handler 返回结果，不发起网络请求。 |
| `NODE_ENV` | `development` | 设为 `production` 启用生产校验与日志级别。 |
| `CONTENT_DIR` | `../himi-content` | 构建期内容目录，也可用 `--content-dir` 指定。 |

运行时配置在启动时读取一次；修改后需重启 Node 进程。Node 服务应位于负责 TLS 终止与静态资源的反向代理之后。

## 内容与图片

`himi-content`（或其他等价的内容目录）是唯一内容源。同步流水线校验源文件，将快照写入被忽略的生成目录，并复制公开资源：

- 配置白名单：`config/site.yaml`、`profile.yaml`、`projects.yaml`、`skills.yaml`、`music.yaml` 与 `footer.html`。
- `data/*.ts` 包含 skills、projects、music、timeline、anime、compass、devices、friends、games；TypeScript 数据经 Node 原生类型剥离加载并转为 JSON。
- `content/**/*.md`（必须包含 `content/spec/about.md`）生成 `documents.json`；`content/` 与 `assets/` 其余文件复制到 `public/content/` 与 `public/assets/`。
- 随后由 `sharp` 将图片预生成为多宽度 WebP/AVIF，写入 `public/media/images/` 并生成 manifest；页面不使用 Astro 按需的 `/_image` 端点。
- CI 与单测使用 [`tests/fixtures/content`](tests/fixtures/content) 下的非真实个人内容夹具。

映射、校验规则与图片档位见 [docs/architecture.md](docs/architecture.md#content-and-images)（英文）。

## 架构

```text
src/
  pages/                 Astro 路由薄壳与静态端点
  middleware.ts          请求 ID、服务装配、语言、守卫、安全响应头
  host/                  组合根、启动期单例与请求上下文
  modules/<name>/        domain › application 端口/用例/组件 › pages · infrastructure 实现
  shared/                UI 壳层、HTTP 客户端、契约
  crosscutting/          i18n、日志、错误、守卫、内容访问、站点与主题运行时
  generated/             被忽略的构建输入（内容、图片 manifest）
  styles/                全局样式入口与语义令牌
  assets/fonts/          入仓字体
build/integration/       构建期 Astro 集成（字体、图标），运行时不得引用
scripts/                 内容同步、图片生成、字体与文档检查
```

依赖方向由测试锁定。修改模块边界前请阅读 [docs/architecture.md](docs/architecture.md)，本地流程与 CI 见 [docs/development.md](docs/development.md)。业务模块开工前先按架构文档 “Extending a module” 中的要求编写简短模块设计说明。

## 业务开工入口

开始业务模块前，请先阅读 [`AGENTS.md`](AGENTS.md)、[`docs/architecture.md`](docs/architecture.md)（重点看 “Extending a module”）与 [`docs/development.md`](docs/development.md)，并结合团队维护的《Himi产品需求分析.md》《Himi接口契约.md》《Himi基础设施交接.md》（位于本仓之外）。模块设计说明至少涵盖：用例、领域规则与数据归属、应用端口与实现、共享契约/接口变更、页面与守卫、持久化/迁移与回滚、测试；先约定接口契约再改代码。

## 贡献、安全与许可

- 欢迎贡献，见 [CONTRIBUTING.md](CONTRIBUTING.md)。
- 漏洞请私下报告，见 [SECURITY.md](SECURITY.md)。
- 项目代码采用 [MIT License](LICENSE) © 2026 Himi233。
- 活跃共享 UI 壳层（`src/shared/ui/`）与视觉设计参考并派生自 **Shirone**（MIT）。第三方包、字体与图标集保留各自许可；`himi-web` 是冻结的历史参考仓，不是运行时依赖。详见 [NOTICE.md](NOTICE.md)、[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 [`LICENSES/`](LICENSES/)。特别注意：`@fancyapps/ui` **不是** MIT 许可，商用前请核对其条款。
