# 旧路由对照与迁移口径

> 状态：基础设施第 3 部分（2026-12-31）冻结；**第 3B 部分已落地首页、文章、工具、关于四个公开内容页**。下表“新 himi 现状”中标注“已实现（3B）”的路由已在本地 SSR 构建验证，线上生效需第 4 部分部署验收；其余行仍为业务阶段规划。依据：`../Himi产品需求分析.md` v2.0 §SITE、`../Himi基础设施交接.md`。

## 1. 路由映射

| 旧 `himi-web` 路由 | 旧用途 / 收敛后现状（module-1） | 新 `himi` 现状（口径） |
| --- | --- | --- |
| `/`、分页 `/<page>/`（`[...page].astro`） | 首页文章列表（分页） | **已实现（3B）**：首页 Banner、站长简介与链接、最新文章区（空态）；分页与真实文章列表待模块 7 接入 `himi-api`（不填静态假数据） |
| `/archive/` | 文章归档 | **已实现（3B）**：主导航“文章”，文章列表与空态；真实数据待模块 7 |
| `/posts/<slug>/`（`posts/[...slug].astro`） | 文章详情 | 业务阶段实现（SSR，`himi-api` 动态文章） |
| `/<permalink>/`（`[...permalink].astro`） | 自定义 permalink 的文章页 | 由文章模块按 `himi-api` permalink 语义实现；旧链接是否保留/重定向由文章模块决定 |
| `/categories/`、`/tags/` | 分类/标签页 | 不进入主导航；是否保留直达页由文章模块按 PRD 决定；基础设施阶段不实现 |
| `/projects/` | 项目页 | **已实现（3B）**：工具页（显示名“工具”，`/projects/` 为唯一主入口；读 himi-content 的 projects 配置/数据并在浏览器端分类筛选；CRUD/详情/搜索待模块 9） |
| `/tools/` | 无独立页（新口径） | **已实现（3B）**：Astro 路由 301 到 `/projects/` |
| `/about/` | 关于页（技术栈、个人插画等） | **已实现（3B）**：渲染 `content/spec/about.md`（`markdown-it`，服务端）与技能清单 `#skills`（21 条） |
| `/skills/` | 技能页（module-1 起 meta refresh 到 `/about/#skills`） | **已实现（3B）**：Astro 路由 301 到 `/about/#skills`；不单独保留技能页内容 |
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
| `/robots.txt`、`/llms.txt`、`/llms-full.txt`、`/widget-data/<name>.json`、`/shell-styles/<sheet>.css` | 旧主题专用端点 | 不迁移（新 `himi` 不继承上游）；如未来需要，另行立契约与需求 |
| `/login`、`/register`、`/me/`、`/admin/`、`/admin/login/` | 旧站无 | 业务阶段新增（SSR；`/me`、`/admin` 需 `noindex`） |
| `/healthz` | — | **已实现**：新 `himi` Node 健康检查（JSON，no-store） |
| `/api/v1/*` | OpenResty 直连 `himi-api` | 保持不变（`/api/` 直连代理，公开只读/健康探测）；登录态业务写操作经 Node BFF（ARCH-04） |
| 404 / 500 | 旧站自定义 404/500 | 新 `himi` 已有 `404.astro`/`500.astro`（固定 i18n 文案、no-store/noindex），业务阶段沿用 |

## 2. 重定向落地约定

- 站点级短表重定向（如 `/skills/`→`/about/#skills`、`/tools/`→`/projects/`）由 Astro 路由以 301 处理（`src/pages/skills.astro`、`tools.astro`，已实现）；OpenResty 不重复配置；如未来需要站点级跳转再按部署文档新增。
- 上表标注“已实现（3B）”的路由已在本地 SSR 构建中验证通过；线上生效需第 4 部分部署验收；旧静态站仍在线作为回滚。
- 旧站二级内容链接（分类/标签/permalink）若需保持可访问，由文章模块上线时给出重定向/跳转表并在 `himi-deploy` 文档记录。
- 旧站页面在旧 `himi-web` 静态站保留作回滚；新 `himi` 上线验收后旧部署按第 4 部分单独确认清理。
