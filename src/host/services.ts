import { type AppConfig, loadConfig } from "@/crosscutting/config";
import { createLogger, type Logger } from "@/crosscutting/logger";
import { type AboutService, createAboutModule } from "@/modules/about";
import { createHttpClient, type MockHandler } from "@/shared/infrastructure/http/client";
import type { RuntimeDependencies } from "./runtime";

/**
 * 组合根 ServiceRegister（ARCH-06）：集中读取配置并装配运行时服务。
 * 请求级服务由 middleware 调用 createServices(process.env, { requestId }) 构建后放入 locals；
 * requestId 透传到该请求的出站请求与脱敏日志。
 */
export type Services = RuntimeDependencies & {
  readonly about: AboutService;
};

export interface ServiceOverrides {
  readonly config?: Partial<AppConfig>;
  readonly logger?: Logger;
  readonly requestId?: string;
  readonly mockHandlers?: Record<string, MockHandler>;
  readonly fetchImpl?: typeof fetch;
  readonly about?: AboutService;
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
    upstream: { name: "himi-api" },
    logger,
    ...(overrides.requestId === undefined ? {} : { requestId: overrides.requestId }),
    ...(overrides.mockHandlers === undefined ? {} : { mockHandlers: overrides.mockHandlers }),
    ...(overrides.fetchImpl === undefined ? {} : { fetchImpl: overrides.fetchImpl }),
  });
  return { config, logger, http, about: overrides.about ?? createAboutModule() };
}
