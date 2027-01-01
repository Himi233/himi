import { createGetHealth, type GetHealth } from "./application/use-cases/get-health";

export interface SystemModuleOverrides {
  readonly now?: () => Date;
}

export interface SystemModule {
  readonly getHealth: GetHealth;
}

export function createSystemModule(overrides: SystemModuleOverrides = {}): SystemModule {
  return { getHealth: createGetHealth({ now: overrides.now }) };
}
