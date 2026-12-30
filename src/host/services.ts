import { type AppConfig, loadConfig } from "@/crosscutting/config";
import { createLogger, type Logger } from "@/crosscutting/logger";
import { createHttpClient, type HttpClient, type MockHandler } from "@/shared/infrastructure/http/client";

/**
 * 组合根 ServiceRegister（ARCH-06）：集中读取配置并装配运行时服务。
 * 请求级服务由 middleware 调用 createServices(process.env) 构建后放入 locals。
 */
export interface Services {
  readonly config: AppConfig;
  readonly logger: Logger;
  readonly http: HttpClient;
}

export interface ServiceOverrides {
  readonly config?: Partial<AppConfig>;
  readonly logger?: Logger;
  readonly mockHandlers?: Record<string, MockHandler>;
  readonly fetchImpl?: typeof fetch;
}

export function createServices(
  env: Record<string, string | undefined> = process.env,
  overrides: ServiceOverrides = {},
): Services {
  const config: AppConfig = { ...loadConfig(env), ...overrides.config };
  const logger = overrides.logger ?? createLogger({ level: config.nodeEnv === "production" ? "info" : "debug" });
  const http = createHttpClient({
    apiBaseUrl: config.apiBaseUrl,
    apiMock: config.apiMock,
    ...(overrides.mockHandlers === undefined ? {} : { mockHandlers: overrides.mockHandlers }),
    ...(overrides.fetchImpl === undefined ? {} : { fetchImpl: overrides.fetchImpl }),
  });
  return { config, logger, http };
}
