/**
 * 跨模块共享契约（与《Himi接口契约.md》总则保持一致）。
 * 资源级请求/响应类型在对应模块进入业务开发、契约章节评审后加入。
 */

/** RFC 7807 ProblemDetails，沿用 himi-api 的错误结构（含 traceId 与校验错误表）。 */
export interface ProblemDetails {
  readonly type?: string;
  readonly title?: string;
  readonly status?: number;
  readonly detail?: string;
  readonly instance?: string;
  readonly traceId?: string;
  readonly errors?: Readonly<Record<string, readonly string[]>>;
}

/** 分页响应公共结构（契约 1.2：from 从 1 开始，默认 pageSize 20，最大 100）；`T` 为条目类型。 */
export interface Pagination<T = unknown> {
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  readonly totalPages: number;
}

/** 新 himi 自身健康检查响应（不是 himi-api 的 /health/live|ready）。 */
export interface HealthResponse {
  readonly status: "ok";
  readonly timestamp: string;
}

/** 契约中已确认的公开只读接口路径（仅收集当前已使用/确认的条目）。 */
export const API_PATHS = {
  systemPing: "/api/v1/system/ping",
} as const;
