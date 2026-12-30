import type { HealthResponse } from "@/shared/contracts";

/** 新 himi 自身健康检查（/healthz）：不依赖数据库或 himi-api。 */
export function getHealth(now: Date = new Date()): HealthResponse {
  return { status: "ok", timestamp: now.toISOString() };
}
