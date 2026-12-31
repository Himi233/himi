import type { AppConfig } from "@/crosscutting/config";
import type { Logger } from "@/crosscutting/logger";
import type { HttpClient } from "@/shared/infrastructure/http/client";

/**
 * 组合根传给模块装配工厂的基础依赖（S2 PR-G1 约定）。
 * 模块在公开入口的工厂参数中按需声明其子集，由 host 注入端口实现；
 * 请求级数据（Cookie、locale 等）必须作为工厂或用例的显式参数传入，不能放进进程级单例。
 */
export interface RuntimeDependencies {
  readonly config: AppConfig;
  readonly logger: Logger;
  readonly http: HttpClient;
}
