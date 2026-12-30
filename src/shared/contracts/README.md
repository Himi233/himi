# `src/shared/contracts/`

跨上下文共享契约的唯一落点（与根目录 `../Himi接口契约.md` 对齐）。只放跨上下文共享的接口签名、类型与常量；接口和它的参数/返回类型必须定义在同一份契约文件里，不允许两个模块各写一份。

## 类型落位

| 类型类别 | 落位 | 说明 |
| --- | --- | --- |
| 跨上下文共享接口签名、请求/响应 DTO、共享枚举/ID/错误码 | `src/shared/contracts/<context>.ts`，经 `index.ts` 导出 | 例如 `SessionUser`、`LoginRequest`、`LoginResponse` |
| 模块自己的实体、值对象、出站端口接口及其参数/返回的领域类型 | `modules/<name>/domain/` | 例如 `AuthGateway` 定义在 auth 的 domain；默认不对外 |
| 与 `himi-api` 对应的 wire DTO | `modules/<name>/infrastructure/` | 多模块共用的响应才提升到 contracts；adapter 做 DTO ↔ domain 映射，页面只见到 domain/契约类型 |
| 页面数据、ViewModel、用例编排内部类型 | `modules/<name>/application/` | 例如 `SiteOverview`；不进入 contracts |

## 约束

- 本目录只含编译期类型与常量字面量，不含实现；不访问 env、网络、存储或浏览器 API。
- 不依赖 `host`、`modules`、`crosscutting`、`shared/infrastructure`，也不依赖外部包；文件自包含。
- 类型只提供编译期约束；运行时参数校验/解构校验由 `domain`/`application` 的纯函数承担。
- 其他上下文需要的查询/服务接口在此定义共享签名，由对应模块的 `infrastructure` 实现、由 `host` 组合根装配；调用方只依赖契约类型，不依赖实现模块。
- 契约变更顺序：先改 `../Himi接口契约.md`，再同步本目录与 `himi-api`，并跑 `pnpm check`、`pnpm test`、`pnpm build`。
- 边界由 `tests/unit/architecture.test.ts` 断言（contracts 自包含、跨模块只能经 contracts 或模块公开出口）和 `tests/unit/contracts.test.ts`（类型层契约）覆盖。
