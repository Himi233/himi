# `src/modules/`

按业务模块（限界上下文）垂直划分。当前模块与页面归属（S2 PR-D 起页面组合由各模块 `application/pages/` 承载；PR-G2 已完成关于页重写，其余过渡页仍由旧主题渲染，重写完成后删除旧主题代码）：

- `home`：首页公共展示（Banner、站长简介与链接、最新文章区壳）；
- `articles`：文章列表（空态；文章主数据源在 himi-api，模块 7 接入）；
- `tools`：工具页（读取 himi-content 的 projects 配置与数据，显示名“工具”，主路由 `/tools/`）；
- `about`：关于页（PR-G2 新分层：`spec/about.md` 渲染 + 技能清单 `#skills`；`domain/model.ts` 定义 `AboutContent`、`domain/ports.ts` 定义 `AboutGateway`，由 `infrastructure/about-gateway.ts` 读取 `crosscutting/content`）；
- `system`：`/healthz` 健康检查纯函数。

这些公共内容页面由第 3B 部分以新分层实现；restore-theme 过渡期外观由旧主题渲染。PR-D 起 `src/pages/*.astro` 只做薄壳，页面组合位于各模块 `application/pages/*.astro`；PR-G2 后剩余过渡页（`home`、`articles`、`tools`）仍被 `tests/unit/architecture.test.ts` 的 `LEGACY_MODULE_PAGE_ALLOWLIST` 锁定（只减不增），重写完成一页即从白名单移除，旧主题代码最终删除。不涉及动态接口、账号与认证（业务开发阶段才试点）。

## 顶层目录与依赖倒置（PR-G1）

`src/` 顶层目标是 `assets/`、`crosscutting/`、`generated/`、`host/`、`modules/`、`pages/`、`shared/`、`styles/`（根文件 `env.d.ts`、`middleware.ts`）；`generated/` 是内容同步与图片清单的机器生成区，`styles/` 是全局样式入口，`assets/fonts/` 入仓长期保留。过渡存量顶层 `components/`、`content/`、`data/` 与旧根文件只减不增，完整并集与目标清单见 `tests/unit/architecture.test.ts` 的 `TARGET_SRC_*`/`LEGACY_*` 与 `docs/architecture.md` §2。

DDD 依赖倒置不是给每个模块都造接口，而是只在出现外部能力或可替换数据边界时落地：`domain/ports.ts` 用领域语言定义端口，`application` 的工厂通过构造参数接收端口并返回用例服务，`infrastructure` 实现端口并做 DTO ↔ 领域模型/错误映射（调用外部 HTTP 时用共享 `HttpClient`/ky；如 `about` 的本地内容读取 adapter 读取 `crosscutting/content`）。存在 `infrastructure/` 的模块必须同时提供 `domain/ports.ts` 与 `index.ts` 装配工厂（工厂实例化端口实现并注入 application）；纯静态内容或 `/healthz` 这类纯规则模块不需要空端口。`host` 组合根（`src/host/runtime.ts` 的 `RuntimeDependencies` 与 `services.ts`）只调用模块 `index.ts` 工厂，并只在 `Services` 上暴露模块服务；页面从 `Astro.locals.services` 取服务。服务端 DI 不使用 Svelte 的 `setContext`/`getContext`（组件树内客户端上下文），请求级数据（Cookie、locale、requestId）显式传参，不能被放进进程级可变单例。

## 新增模块

```text
src/modules/<name>/
  application/    用例编排与页面数据装配（service）、页面组合（pages/*.astro）、模块组件（components）
  domain/         类型、纯校验规则、状态机/业务规则（不依赖外层）；ports.ts 定义外部/可替换边界（按需）
  infrastructure/ 端口实现、adapter（调用 himi-api / 外部资源）（仅有外部能力时）
  index.ts        模块公开出口与装配工厂（存在 infrastructure 时必需；只导出允许跨模块使用的符号）
```

依赖方向（详见 `docs/architecture.md` 与 PRD ARCH-06）：

- `pages`（`src/pages` 薄壳，渲染 `modules/<name>/application/pages/*.astro`）→ `modules/<name>/application` → `modules/<name>/domain` + `shared/contracts` + `crosscutting`；`application` 不依赖任何 infrastructure、`ky` 或 `fetch`；
- `modules/<name>/infrastructure` 实现该模块 `domain/ports.ts` 定义的端口，只能被本模块 infrastructure 与其 `index.ts` 引用（`host` 也只经 `index.ts` 装配）；**只有基础设施层可以发起外部请求**；
- 模块组件不得直连 HTTP 或读取服务端状态；浏览器交互经页面动作/路由处理器调用应用服务；
- 跨模块只能通过 `shared/contracts` 或模块公开出口；禁止反向依赖与跨模块内部深导入；
- `host` 组合根通过 `RuntimeDependencies` 调用各模块的 `index.ts` 装配工厂，把模块服务加入 `Services`，不深导入 adapter；
- 请求级 DI 由组合根/显式参数完成；Svelte `setContext`/`getContext` 只属于客户端组件树，不用于服务端领域/应用服务注入。

## 类型落位

- 跨上下文共享接口签名、请求/响应 DTO、共享枚举/ID/错误码 → `src/shared/contracts/<context>.ts`（接口与类型同处，规则见该目录 `README.md`）；
- 模块自己的实体/值对象、出站端口接口及其参数/返回的领域类型 → `domain/`（接口按需放 `domain/ports.ts`）；
- 与 `himi-api` 对应的 wire DTO 与映射 → `infrastructure/`（多模块共用才提升到 contracts）；
- 页面数据、ViewModel、用例内部类型 → `application/`，不进 contracts；
- `pages` 只可调用 `modules/<name>/application/...` 或模块公开出口（通常通过 `Astro.locals.services`）；`modules/<name>/infrastructure` 仅限本模块 infrastructure 与本模块 `index.ts` 引用，跨模块/`host` 不直接引用 adapter。

业务模块引入新接口时先改《Himi接口契约.md》（契约先行），再同步 `shared/contracts` 与 `himi-api`。
