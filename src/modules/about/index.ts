import type { IAboutContentSource } from "./application/ports";
import { createGetAboutPage } from "./application/use-cases/get-about-page";
import { createAboutContentSource } from "./infrastructure/implementations/about-content-source";

export interface AboutModuleOverrides {
  readonly contentSource?: IAboutContentSource;
}

export interface AboutModule {
  readonly getAboutPage: ReturnType<typeof createGetAboutPage>;
}

/** 模块公开装配出口：本地实现或测试端口通过构造函数注入 application 用例。 */
export function createAboutModule(overrides: AboutModuleOverrides = {}): AboutModule {
  const contentSource = overrides.contentSource ?? createAboutContentSource();
  return { getAboutPage: createGetAboutPage({ contentSource }) };
}

export type { IAboutContentSource } from "./application/ports";
export type { AboutPageData, AboutSkillsData, GetAboutPage } from "./application/use-cases/get-about-page";
