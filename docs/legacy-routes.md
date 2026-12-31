# 旧站路由对照与现状

> 状态（2026-12-31，S2 主题重写终态）：四个公开内容页 `/`、`/archive/`、`/tools/`、`/about/` 均由 `modules/<name>/application/pages/*.astro` 渲染，外壳为 `shared/ui/layouts/AppLayout.astro`；旧 `himi-web` 主题目录与兼容层已全部删除。`/tools/` 是工具页唯一主入口；`/projects/` 与 `/skills/` **不设路由、不重定向，返回 404**；技能清单固定展示在 `/about/#skills`。下表的“已实现”指当前仓库代码；代码合并/部署后才会在线上生效。

| 旧 `himi-web` 路由 | 旧用途 | 新 `himi` 现状（S2 终态） |
| --- | --- | --- |
| `/`、分页 `/<page>/` | 首页文章列表（分页） | `/` 已实现：新分层 `HomePage`（Banner、简介、最新文章空态），经 `HomeGateway` 取站点资料；分页与真实文章列表待模块 7 接入 `himi-api`，不填静态假数据 |
| `/archive/` | 文章归档 | 已实现：新分层 `ArticlesPage`，当前只呈空态；真实数据待模块 7 |
| `/posts/<slug>/` | 文章详情 | 业务阶段实现（SSR，经 `himi-api`，模块 7） |
| `/<permalink>/` | 自定义 permalink | 由文章模块按 `himi-api` 语义实现；旧链接是否保留/重定向由文章模块决定 |
| `/categories/`、`/tags/` | 分类/标签 | 业务阶段按 PRD 决定；当前不实现、不进主导航 |
| `/tools/` | 新口径的独立工具页 | 已实现：唯一主入口（200），读 `himi-content` 的 projects 配置/数据，`ToolCatalog.svelte` 浏览器端分类筛选；CRUD/详情/搜索待模块 9 |
| `/projects/` | 项目页 | 不提供（404）；旧“保留 `/projects/` 主入口”口径作废 |
| `/about/` | 关于页 | 已实现：新分层 `AboutPage` + `SkillSection.svelte`，经 `AboutGateway` 读取 `content/spec/about.md` 并渲染技能清单 `#skills` |
| `/skills/` | 技能页 | 不提供（404）；技能清单固定在 `/about/#skills` |
| `/rss/` | RSS 使用指南 | 业务阶段重写文案/样式（SITE-05） |
| `/rss.xml` | RSS 2.0 | 业务阶段基于 `himi-api` 生成（PUB-05） |
| `/atom/`、`/atom.xml` | Atom 指南与 Atom 1.0 | 已废弃，404（SITE-05） |
| `/friends/`、`/compass/` | 友链、探索 | 暂不展示（SITE-07），不迁移数据/组件 |
| `/anime/`、`/albums/`、`/devices/`、`/games/`、`/moments/` | 静态展示页 | 本期不实现（SITE-08），不迁移数据/组件 |
| `/timeline/` | 时间线 | 不迁移；动态内容以 `/about/` 的 Now 呈现（SITE-11） |
| `/series/`、`/series/<slug>/` | 系列列表/详情 | 本期不实现（0 系列） |
| `/robots.txt` | 旧主题专用端点 | 已实现：独立页面 `src/pages/robots.txt.ts`，构建期 `prerender` 静态输出 |
| `/shell-styles/<sheet>.css`、`/widget-data/<name>.json` | 旧主题专用端点 | 已由共享壳层保留：`src/pages/shell-styles/[sheet].css.ts`、`src/pages/widget-data/[name].json.ts`，均为构建期 `prerender` 静态文件 |
| `/llms.txt`、`/llms-full.txt` | 旧主题专用端点 | 不迁移 |
| `/sitemap-index.xml`、`/sitemap-0.xml` | SEO | 由 `@astrojs/sitemap` 构建期生成 |
| `/login`、`/register`、`/me/`、`/admin/`、`/admin/login/` | 旧站无 | 业务阶段新增（SSR；`/me`、`/admin` 需 `noindex`） |
| `/healthz` | — | 已实现：Node 健康检查（JSON，no-store） |
| `/api/v1/*` | OpenResty 直连 `himi-api` | 保持不变（公开只读/健康探测）；登录态业务写操作经 Node BFF（ARCH-04） |
| 404 / 500 | 旧站自定义错误页 | 已实现：`src/pages/404.astro`、`500.astro`，使用新分层样式与固定 i18n 文案 |

## 约定

- 不设站点级短表重定向：`/tools/` 200（主入口）；`/projects/`、`/skills/` 404；OpenResty 与 Astro 均不配置重定向。
- 文章模块上线若需保留旧分类/标签/permalink 的可达性，由文章模块给出重定向表并同步 `himi-deploy` 文档。
- 旧 `himi-web` 静态部署已在 S1 清理归档；当前线上发布与回滚点以 `../himi-deploy/docs/deployment.md` 为准，记录中的历史发布点不代表当前线上版本。
