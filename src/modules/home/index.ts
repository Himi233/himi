import type { HomeContentSource } from "./application/ports";
import { createGetHomePage } from "./application/use-cases/get-home-page";
import { createHomeContentSource } from "./infrastructure/implementations/home-content-source";

export interface HomeModuleOverrides {
  readonly homeContentSource?: HomeContentSource;
}

export interface HomeModule {
  readonly getHomePage: ReturnType<typeof createGetHomePage>;
}

export function createHomeModule(overrides: HomeModuleOverrides = {}): HomeModule {
  const homeContentSource = overrides.homeContentSource ?? createHomeContentSource();
  return { getHomePage: createGetHomePage({ homeContentSource }) };
}

export type { HomeContentSource } from "./application/ports";
export type { GetHomePage, HomePageData } from "./application/use-cases/get-home-page";
