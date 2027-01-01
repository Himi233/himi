import type { AppConfig } from "@/crosscutting/config";
import type { Logger } from "@/crosscutting/logger";
import { type AboutModule, createAboutModule } from "@/modules/about";
import { type ArticlesModule, createArticlesModule } from "@/modules/articles";
import { createHomeModule, type HomeModule } from "@/modules/home";
import { createSystemModule, type SystemModule } from "@/modules/system";
import { createToolsModule, type ToolsModule } from "@/modules/tools";
import type { MockHandler } from "@/shared/infrastructure/http/client";
import { createRuntimeDependencies, type RuntimeDependencies } from "./runtime";

/**
 * 组合根（ARCH-06）：启动时显式装配全部基础依赖与模块，模块只经公开 index.ts 接入。
 * services 可在进程内共享；请求级 requestId、locale、Cookie 仍由每次请求显式传递。
 */
export type Services = RuntimeDependencies & {
  readonly about: AboutModule;
  readonly articles: ArticlesModule;
  readonly home: HomeModule;
  readonly system: SystemModule;
  readonly tools: ToolsModule;
};

export interface ApplicationOverrides {
  readonly config?: Partial<AppConfig>;
  readonly logger?: Logger;
  readonly mockHandlers?: Record<string, MockHandler>;
  readonly fetchImpl?: typeof fetch;
  readonly about?: AboutModule;
  readonly articles?: ArticlesModule;
  readonly home?: HomeModule;
  readonly system?: SystemModule;
  readonly tools?: ToolsModule;
}

/** 显式创建应用组合；测试通过 overrides 注入假模块/假端口。 */
export function createApplication(
  env: Record<string, string | undefined> = process.env,
  overrides: ApplicationOverrides = {},
): Services {
  const runtime = createRuntimeDependencies(env, overrides);
  return {
    ...runtime,
    about: overrides.about ?? createAboutModule(),
    articles: overrides.articles ?? createArticlesModule(),
    home: overrides.home ?? createHomeModule(),
    system: overrides.system ?? createSystemModule(),
    tools: overrides.tools ?? createToolsModule(),
  };
}
