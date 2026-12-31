# `src/modules/`

按业务模块（限界上下文）垂直划分。当前模块与页面归属（S2 PR-D 起页面组合由各模块 `application/pages/` 承载；过渡期仍由旧主题渲染，重写完成后删除旧主题代码）：

- `home`：首页公共展示（Banner、站长简介与链接、最新文章区壳）；
- `articles`：文章列表（空态；文章主数据源在 himi-api，模块 7 接入）；
- `tools`：工具页（读取 himi-content 的 projects 配置与数据，显示名“工具”，主路由 `/tools/`）；
- `about`：关于页（`spec/about.md` 渲染 + 技能清单 `#skills`）；
- `system`：`/healthz` 健康检查纯函数。

这些公共内容页面由第 3B 部分以新分层实现；restore-theme 过渡期外观由旧主题渲染。PR-D 起 `src/pages/*.astro` 只做薄壳，页面组合位于各模块 `application/pages/*.astro`，过渡期这些页面渲染旧主题并被 `tests/unit/architecture.test.ts` 的 `LEGACY_MODULE_PAGE_ALLOWLIST` 锁定（只减不增）；重写完成一页即从白名单移除，旧主题代码最终删除。不涉及动态接口、账号与认证（业务开发阶段才试点）。

## 新增模块

```text
src/modules/<name>/
  application/    用例编排与页面数据装配（service）、页面组合（pages/*.astro）、模块组件（components）
  domain/         类型、纯校验规则、状态机/业务规则（不依赖基础设施）
  infrastructure/ services 实现、adapter（调用 himi-api / 外部资源）
  index.ts        模块公开出口（只导出允许跨模块使用的符号）
```

依赖方向（详见 `docs/architecture.md` 与 PRD ARCH-06）：

- `pages`（`src/pages` 薄壳，渲染 `modules/<name>/application/pages/*.astro`）→ `modules/<name>/application` → `modules/<name>/domain` + `shared/contracts` + `shared/infrastructure` + `crosscutting`；
- `modules/<name>/infrastructure` 实现该模块 `domain` 定义的能力；**只有基础设施层可以发起外部请求**；
- 模块组件不得直连 HTTP 或读取服务端状态；浏览器交互经页面动作/路由处理器调用应用服务；
- 跨模块只能通过 `shared/contracts` 或模块公开出口；禁止反向依赖与跨模块内部深导入；
- `host` 组合根可依赖各模块的装配出口。

## 类型落位

- 跨上下文共享接口签名、请求/响应 DTO、共享枚举/ID/错误码 → `src/shared/contracts/<context>.ts`（接口与类型同处，规则见该目录 `README.md`）；
- 模块自己的实体/值对象、出站端口接口及其参数/返回的领域类型 → `domain/`；
- 与 `himi-api` 对应的 wire DTO 与映射 → `infrastructure/`（多模块共用才提升到 contracts）；
- 页面数据、ViewModel、用例内部类型 → `application/`，不进 contracts；
- `pages` 只可调用 `modules/<name>/application/...` 或模块公开出口；`modules/<name>/infrastructure` 仅限本模块 infrastructure、本模块 `index.ts` 与 `host` 组合根引用。

业务模块引入新接口时先改《Himi接口契约.md》（契约先行），再同步 `shared/contracts` 与 `himi-api`。
