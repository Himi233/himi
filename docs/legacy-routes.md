# 旧路由对照与迁移口径

> 状态（2026-12-31，restore-theme 已上线；H2 静态图片与静态端点已落地；S2 PR-G2 关于页已重写）：旧站外观已最大程度恢复（恢复旧 `himi-web` 主题外壳/组件/样式/音乐栏/Swup）；工具页唯一主入口为 `/tools/`，用户选定不保留旧链接（`/projects/` 与 `/skills/` 不设路由、不重定向，返回 404）；技能清单固定展示在 `/about/` 的 `#skills` 锚点。关于页已按新分层重写（`modules/about/application/pages/AboutPage.astro` + `SkillSection.svelte`，`AboutGateway` 端口由 adapter 读取 `crosscutting/content`），其余首页/文章/工具内容区仍为旧主题过渡实现。H2 后图片直出 `/media/images/**`，`robots.txt`、`shell-styles`、`widget-data` 为构建期静态文件。S2 重写后删除旧主题过渡代码。依据：`../Himi产品需求分析.md` v2.0、`../Himi基础设施交接.md`。

## 1. 路由映射

| 旧 `himi-web` 路由 | 旧用途 / 收敛后现状（module-1） | 新 `himi` 现状（restore-theme 口径） |
| --- | --- | --- |
| `/`、分页 `/<page>/`（`[...page].astro`） | 首页文章列表（分页） | **已实现（restore-theme 过渡）**：旧主题首页（Banner/简介/最新文章区，空态）；分页与真实文章列表待模块 7 接入 `himi-api`（不填静态假数据） |
| `/archive/` | 文章归档 | **已实现（restore-theme 过渡）**：主导航“文章”，旧主题文章列表与空态；真实数据待模块 7 |
| `/posts/<slug>/`（`posts/[...slug].astro`） | 文章详情 | 业务阶段实现（SSR，`himi-api` 动态文章） |
| `/<permalink>/`（`[...permalink].astro`） | 自定义 permalink 的文章页 | 由文章模块按 `himi-api` permalink 语义实现；旧链接是否保留/重定向由文章模块决定 |
| `/categories/`、`/tags/` | 分类/标签页 | 不进入主导航；是否保留直达页由文章模块按 PRD 决定；基础设施阶段不实现 |
| `/tools/` | 无独立页（新口径） | **已实现（restore-theme）**：工具页唯一主入口（200），显示名“工具”，读 `himi-content` 的 `projects` 配置/数据，分类筛选在浏览器端；CRUD/详情/搜索待模块 9 |
| `/projects/` | 项目页 | **不提供（404）**：用户 2026-12-31 选方案 1，删除 `src/pages/projects.astro`，不设重定向；旧的“保留 `/projects/` 主入口”口径作废 |
| `/about/` | 关于页（技术栈、个人插画等） | **已实现（新分层，PR-G2）**：`AboutPage.astro` + `SkillSection.svelte`，渲染 `about.md` 与技能清单 `#skills`；旧主题 Markdown/SkillCard/SkillSection 已删除 |
| `/skills/` | 技能页（module-1 起 meta refresh 到 `/about/#skills`） | **不提供（404）**：删除 `src/pages/skills.astro`，不设重定向；技能清单固定在 `/about/#skills` |
| `/rss/` | RSS 使用指南页 | 保留 RSS 引导页（SITE-05；业务阶段重写文案/样式） |
| `/rss.xml` | RSS 2.0 XML（旧 `@astrojs/rss`） | 保留 RSS（SITE-05）；按 PRD PUB-05 运行期基于 `himi-api` 生成（业务阶段实现） |
| `/atom/`、`/atom.xml` | Atom 指南与 Atom 1.0（module-1 已移除） | 已废弃；404（SITE-05） |
| `/friends/` | 友链页 | 暂不展示（SITE-07 口径）；不迁移数据/组件 |
| `/compass/` | 探索页 | 暂不展示（SITE-07 口径）；不迁移数据/组件 |
| `/anime/` | 番剧页（旧构建期数据同步） | 本期不实现（SITE-08 空页面不实现；数据/组件不迁移） |
| `/albums/`、`/albums/<id>/` | 相册 | 本期不实现 |
| `/devices/` | 设备页 | 本期不实现 |
| `/games/` | 游戏页 | 本期不实现 |
| `/moments/` | 动态页 | 本期不实现（能力去留按 PRD 在业务阶段定） |
| `/timeline/` | 时间线页 | 不迁移；动态进程内容以 `/about/` 的 Now 呈现（SITE-11） |
| `/series/`、`/series/<slug>/` | 系列列表/详情 | 本期不实现（0 系列；能力是否保留按 PRD） |
| `/robots.txt`、`/llms.txt`、`/llms-full.txt`、`/widget-data/<name>.json`、`/shell-styles/<sheet>.css` | 旧主题专用端点 | `/robots.txt` 已以独立路由恢复（构建期 prerender：`User-agent: *` / `Disallow: /_astro/` / `Sitemap`，H2）；`/shell-styles/[sheet].css.ts` 与 `/widget-data/[name].json.ts` 随 restore-theme 恢复并在 H2 改为构建期 prerender 静态文件；`/llms.txt`、`/llms-full.txt` 不迁移；`/sitemap-index.xml`、`/sitemap-0.xml` 由 `@astrojs/sitemap` 构建期生成 |
| `/login`、`/register`、`/me/`、`/admin/`、`/admin/login/` | 旧站无 | 业务阶段新增（SSR；`/me`、`/admin` 需 `noindex`） |
| `/healthz` | — | **已实现**：新 `himi` Node 健康检查（JSON，no-store） |
| `/api/v1/*` | OpenResty 直连 `himi-api` | 保持不变（`/api/` 直连代理，公开只读/健康探测）；登录态业务写操作经 Node BFF（ARCH-04） |
| 404 / 500 | 旧站自定义 404/500 | 新 `himi` 已有 `404.astro`/`500.astro`；restore-theme 下由旧主题页面/全局样式呈现，业务阶段沿用 |

## 2. 约定

- 不设站点级短表重定向：`/tools/` 200（主入口）、`/projects/` 与 `/skills/` 404；OpenResty 与 Astro 均不配置重定向（用户 2026-12-31 方案 1）。
- 上表“已实现”的路由在 restore-theme 本地构建/冒烟中验证；合并并部署后生效。
- 旧站二级内容链接（分类/标签/permalink）若后续决定保留可访问性，由文章模块上线时给出重定向表并在 `himi-deploy` 文档记录。
- 旧 `himi-web` 静态部署（release `20261230215859` / 回滚点 `20261227230245`）保留作回滚，清理按第 4.7 步单独确认执行。
