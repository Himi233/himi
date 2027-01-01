import { type AppConfig, loadConfig } from "@/crosscutting/config";
import { createLogger, type Logger } from "@/crosscutting/logger";
import { createHttpClient, type HttpClient, type MockHandler } from "@/shared/infrastructure/http/client";

/**
 * 启动时构造一次的基础依赖：配置、日志和上游 HTTP 客户端。
 * 请求级数据（requestId、Cookie、locale 等）不得写入这些对象，必须作为请求上下文或用例参数显式传入。
 */
export interface RuntimeDependencies {
  readonly config: AppConfig;
  readonly logger: Logger;
  readonly http: HttpClient;
}

export interface RuntimeOverrides {
  readonly config?: Partial<AppConfig>;
  readonly logger?: Logger;
  readonly mockHandlers?: Record<string, MockHandler>;
  readonly fetchImpl?: typeof fetch;
}

/** 启动期读取一次 env 并构造基础依赖；HttpClient 不在实例内绑定请求级 requestId。 */
export function createRuntimeDependencies(
  env: Record<string, string | undefined> = process.env,
  overrides: RuntimeOverrides = {},
): RuntimeDependencies {
  const config: AppConfig = { ...loadConfig(env), ...overrides.config };
  const logger = overrides.logger ?? createLogger({ level: config.nodeEnv === "production" ? "info" : "debug" });
  const http = createHttpClient({
    apiBaseUrl: config.apiBaseUrl,
    apiMock: config.apiMock,
    upstream: { name: "himi-api" },
    logger,
    ...(overrides.mockHandlers === undefined ? {} : { mockHandlers: overrides.mockHandlers }),
    ...(overrides.fetchImpl === undefined ? {} : { fetchImpl: overrides.fetchImpl }),
  });
  return { config, logger, http };
}
