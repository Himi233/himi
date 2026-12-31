# `src/modules/`

按业务模块（限界上下文）垂直划分。当前模块（S2 终态；`src/pages/*.astro` 只是薄壳，渲染各模块 `application/pages/*.astro`）：

- `home`：首页公共展示（Banner、站长简介与链接、最新文章空态）；`HomeGateway` 端口读取 `crosscutting/content`，页面组合 `application/pages/HomePage.astro`；
- `articles`：文章页（`ArticlesPage.astro`），当前只呈空态；文章主数据源在 `himi-api`，模块 7 接入；
- `tools`：工具页唯一主入口 `/tools/`（显示名“工具”），读 `himi-content` 的 projects 配置/数据，端口服务产出 ViewModel 后由 `ToolCatalog.svelte` 展示分类筛选；CRUD/详情/搜索待模块 9；
- `about`：关于页（`AboutPage.astro` + `SkillSection.svelte`）；`domain/model.ts` 定义 `AboutContent`，`domain/ports.ts` 定义 `AboutGateway`，`infrastructure/about-gateway.ts` 读取 `crosscutting/content`；服务端 Markdown 渲染 + 技能清单 `#skills`；
- `system`：`/healthz` 健康检查纯函数，无 `infrastructure/`。

账号、认证与受保护路由属于业务开发阶段（模块 11 起），当前不实现。四个公开内容页与共享壳层按 `Astro.locals.locale` 输出 `zh-CN`/`en`。

## 顶层目录与依赖倒置

`src/` 顶层固定为 `assets/`、`crosscutting/`、`generated/`、`host/`、`modules/`、`pages/`、`shared/`、`styles/`（根文件仅 `env.d.ts`、`middleware.ts`）；`generated/` 是内容同步与图片清单的机器生成区，`styles/` 是全局样式入口，`assets/fonts/` 入仓长期保留。旧主题顶层、旧根文件与旧别名已全部删除；`tests/unit/architecture.test.ts` 以终态清单断言不得回归，详见 `docs/architecture.md` §2–§3。

仅当模块需要外部能力或可替换数据边界时定义端口：`domain/ports.ts` 用领域语言声明能力，`application` 的工厂通过构造参数接收端口并返回用例服务，`infrastructure` 实现端口并做 DTO ↔ 领域模型/错误映射（调用外部 HTTP 用共享 `HttpClient`/ky；`home`/`about` 的本地内容读取 adapter 读取 `crosscutting/content`）。存在 `infrastructure/` 的模块必须同时提供 `domain/ports.ts` 与公开装配出口 `index.ts`（工厂实例化端口实现并注入 application）；纯静态/纯规则模块（`system`）不造空端口。`host` 组合根（`src/host/runtime.ts` 的 `RuntimeDependencies` 与 `services.ts`）只调用模块 `index.ts` 工厂并在 `Services` 暴露模块服务；页面从 `Astro.locals.services` 取服务，不自行创建 adapter。服务端 DI 不使用 Svelte `setContext`/`getContext`（客户端组件树上下文）；请求级数据（Cookie、locale、requestId）显式传参，不放进进程级可变单例。

## 新增模块

```text
src/modules/<name>/
  application/    用例编排与页面数据装配（service）、页面组合（pages/*.astro）、模块组件（components）
  domain/         类型、纯校验规则、状态机/业务规则；ports.ts 定义外部/可替换边界（按需）
  infrastructure/ 端口实现与 adapter（有外部能力或可替换数据边界时）
  index.ts        模块公开出口与装配工厂（存在 infrastructure 时必需；只导出允许跨模块使用的符号）
```

依赖方向（详见 `docs/architecture.md` 与 PRD ARCH-06）：

- `pages`（`src/pages` 薄壳）→ `modules/<name>/application` → `modules/<name>/domain` + `shared/contracts` + `crosscutting`；`application` 不依赖任何 infrastructure、`ky` 或 `fetch`；
- `modules/<name>/infrastructure` 实现本模块 `domain/ports.ts` 的端口，只在自身 infrastructure 与其 `index.ts` 内可见（`host` 也只经 `index.ts` 装配）；**只有基础设施层可以发起外部请求**；
- 模块组件不得直连 HTTP 或读取服务端状态；浏览器交互经页面动作/路由处理器调用应用服务；
- 跨模块只能通过 `shared/contracts` 或模块公开出口；禁止反向依赖与跨模块内部深导入；
- `host` 组合根通过 `RuntimeDependencies` 调用各模块 `index.ts` 装配工厂，把模块服务加入 `Services`；
- 请求级 DI 由组合根/显式参数完成；Svelte `setContext`/`getContext` 只属于客户端组件树。

## 类型落位

- 跨上下文共享接口签名、请求/响应 DTO、共享枚举/ID/错误码 → `src/shared/contracts/<context>.ts`（接口与类型同处，规则见该目录 README）；
- 模块自己的实体/值对象、出站端口接口及其领域类型 → `domain/`（接口按需放 `domain/ports.ts`）；
- 与 `himi-api` 对应的 wire DTO 与映射 → `infrastructure/`（多模块共用才提升到 contracts）；
- 页面数据、ViewModel、用例内部类型 → `application/`，不进 contracts；
- `modules/<name>/infrastructure` 仅限本模块 infrastructure 与本模块 `index.ts` 引用，跨模块/`host` 不直接引用 adapter。

业务模块引入新接口时先改《Himi接口契约.md》（契约先行），再同步 `shared/contracts` 与 `himi-api`。
