import type { HealthResponse } from "@/shared/contracts";

export interface GetHealthDependencies {
  /** 时间来源可替换，便于测试与显式注入。 */
  readonly now?: () => Date;
}

/** 新 himi 自身健康检查（/healthz）：不依赖数据库或 himi-api。 */
export function createGetHealth({ now = () => new Date() }: GetHealthDependencies = {}) {
  return (): HealthResponse => ({ status: "ok", timestamp: now().toISOString() });
}

export type GetHealth = ReturnType<typeof createGetHealth>;
