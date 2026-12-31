import ky, { HTTPError } from "ky";
import { AppError } from "@/crosscutting/error";
import type { Logger } from "@/crosscutting/logger";
import type { ProblemDetails } from "@/shared/contracts";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type ApiErrorKind = "http" | "network" | "timeout" | "parse" | "mock";

/** 出站请求错误。消息只供服务端日志/排查，不直接下发浏览器。 */
export class ApiError extends AppError {
  readonly kind: ApiErrorKind;
  readonly problem: ProblemDetails | undefined;

  constructor(
    message: string,
    options: { kind: ApiErrorKind; status?: number; problem?: ProblemDetails; cause?: unknown },
  ) {
    super(message, {
      code: `API_${options.kind.toUpperCase()}`,
      status: options.status ?? 502,
      expose: false,
      cause: options.cause,
    });
    this.name = "ApiError";
    this.kind = options.kind;
    this.problem = options.problem;
  }
}

export interface HttpRequestOptions {
  method?: HttpMethod;
  query?: Record<string, string | number | boolean | undefined>;
  /** 允许调用方透传所需请求头（例如 Node BFF 转发 Cookie）；日志中不得输出这些头。 */
  headers?: Record<string, string>;
  /** JSON 请求体；骨架期只支持 JSON。 */
  body?: unknown;
  timeoutMs?: number;
  /** 覆盖本次调用的请求 ID；默认使用客户端绑定的 BFF requestId。 */
  requestId?: string;
}

export interface HttpMockContext {
  readonly method: HttpMethod;
  readonly path: string;
  readonly query: Record<string, string | number | boolean | undefined>;
  readonly headers: Record<string, string>;
  readonly body?: unknown;
  readonly requestId?: string;
}

export type MockHandler = (context: HttpMockContext) => unknown | Promise<unknown>;

export interface HttpClient {
  request<T>(path: string, options?: HttpRequestOptions): Promise<T>;
  get<T>(path: string, options?: HttpRequestOptions): Promise<T>;
}

/** 每个 HttpClient 实例对应一个上游；策略只影响该上游。 */
export interface HttpUpstreamPolicy {
  /** 写入脱敏日志的安全标识，不包含地址或凭据。 */
  name?: string;
  timeoutMs?: number;
  /** 仅幂等方法（GET/HEAD）失败时的重试次数；POST/PUT/PATCH/DELETE 不重试。 */
  retryLimit?: number;
  retryableStatusCodes?: readonly number[];
}

export interface HttpClientConfig {
  apiBaseUrl: string;
  /** 开发/测试用 API mock 开关（HIMI_API_MOCK）；开启后不发任何网络请求。 */
  apiMock?: boolean;
  /** mock 处理器表：键为 "METHOD /path"（不含 /api/v1 前缀时按调用原样匹配）。 */
  mockHandlers?: Record<string, MockHandler>;
  fetchImpl?: typeof fetch;
  /** 上游名称、超时、重试与可重试状态码；未给出的字段回退到顶层旧字段或默认值。 */
  upstream?: HttpUpstreamPolicy;
  /** BFF 请求级 ID，由 middleware 透传到出站 X-Request-Id 与日志。 */
  requestId?: string;
  /** 请求完成/失败时输出脱敏摘要；不传则不记日志。 */
  logger?: Logger;
  /** @deprecated 优先在 upstream.timeoutMs 配置。 */
  timeoutMs?: number;
  /** @deprecated 优先在 upstream.retryLimit 配置。 */
  retryLimit?: number;
}

const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_RETRY_LIMIT = 2;
const RETRYABLE_METHODS = ["get", "head"] as const;
const RETRYABLE_STATUS_CODES = [408, 429, 500, 502, 503, 504];
const DEFAULT_UPSTREAM_NAME = "himi-api";
const REQUEST_ID_HEADER = "X-Request-Id";

interface ResolvedUpstreamPolicy {
  readonly name: string;
  readonly timeoutMs: number;
  readonly retryLimit: number;
  readonly retryableStatusCodes: readonly number[];
}

type HttpCallMode = "http" | "mock";

interface HttpLogMeta {
  readonly requestId?: string;
  readonly upstream: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly status?: number;
  readonly outcome: "ok" | "error";
  readonly errorKind?: ApiErrorKind;
  readonly durationMs: number;
  readonly mode: HttpCallMode;
}

function isProblemDetails(value: unknown): value is ProblemDetails {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizePath(path: string): string {
  return path.startsWith("/") ? path : `/${path}`;
}

function buildUrl(apiBaseUrl: string, path: string, query: HttpRequestOptions["query"]): URL {
  const url = new URL(`${apiBaseUrl}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

function isAbortLike(error: unknown): boolean {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

function findHeader(headers: Record<string, string>, name: string): string | undefined {
  const lowerName = name.toLowerCase();
  const key = Object.keys(headers).find((header) => header.toLowerCase() === lowerName);
  return key === undefined ? undefined : headers[key];
}

function resolveUpstreamPolicy(config: HttpClientConfig): ResolvedUpstreamPolicy {
  const upstream = config.upstream ?? {};
  return {
    name: upstream.name ?? DEFAULT_UPSTREAM_NAME,
    timeoutMs: upstream.timeoutMs ?? config.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    retryLimit: upstream.retryLimit ?? config.retryLimit ?? DEFAULT_RETRY_LIMIT,
    retryableStatusCodes: upstream.retryableStatusCodes ?? RETRYABLE_STATUS_CODES,
  };
}

/** 只输出可安全记录的方法、路径、上游名、状态与耗时；不记录请求头、查询、请求体或响应体。 */
function logHttpResult(logger: Logger | undefined, meta: HttpLogMeta): void {
  if (logger === undefined) return;
  const fields: Record<string, unknown> = {
    upstream: meta.upstream,
    method: meta.method,
    path: meta.path,
    outcome: meta.outcome,
    mode: meta.mode,
    durationMs: meta.durationMs,
  };
  if (meta.requestId !== undefined) fields.requestId = meta.requestId;
  if (meta.status !== undefined) fields.status = meta.status;
  if (meta.errorKind !== undefined) fields.errorKind = meta.errorKind;

  try {
    if (meta.outcome === "ok") {
      logger.info("http request completed", fields);
    } else if (meta.errorKind === "http" && meta.status !== undefined && meta.status < 500) {
      logger.warn("http request failed", fields);
    } else {
      logger.error("http request failed", fields);
    }
  } catch {
    // 日志输出失败不得改变请求结果。
  }
}

/**
 * 统一的 himi-api HTTP 客户端骨架（ARCH-04 / DEV-06）。
 * - 基于 ky（fetch 封装）；仅 shared/infrastructure/http 可直接 import ky，业务模块经 domain 端口 + infrastructure 适配器调用；
 * - 仅基础设施层调用；
 * - 把非 2xx 响应映射为 ApiError（保留 ProblemDetails）；网络错误/超时/非法 JSON 分别归类；
 * - 固定顺序：准备请求与 X-Request-Id → 按上游策略执行（超时/重试，或 mock）→ 归一化响应/错误 → 脱敏日志；
 * - 仅对 GET/HEAD 启用重试（默认 2 次；默认状态码 408/429/500/502/503/504 与网络错误；超时不重试）；
 * - 认证与 Cookie 由调用方显式传入，客户端不做全局 Cookie/令牌注入；
 * - 不记录请求头/查询/请求体/响应体，避免凭据与个人数据进入日志。
 */
export function createHttpClient(config: HttpClientConfig): HttpClient {
  const apiBaseUrl = config.apiBaseUrl.replace(/\/+$/, "");
  const fetchImpl = config.fetchImpl ?? fetch;
  const upstream = resolveUpstreamPolicy(config);
  const client = ky.create({
    fetch: (request, init) => fetchImpl(request, init),
    throwHttpErrors: true,
    timeout: upstream.timeoutMs,
    totalTimeout: false,
    retry: {
      limit: upstream.retryLimit,
      methods: RETRYABLE_METHODS,
      statusCodes: [...upstream.retryableStatusCodes],
    },
  });

  async function request<T>(path: string, options: HttpRequestOptions = {}): Promise<T> {
    const startedAt = Date.now();
    const method: HttpMethod = options.method ?? "GET";
    const normalizedPath = normalizePath(path);
    const headers: Record<string, string> = { Accept: "application/json", ...(options.headers ?? {}) };
    const explicitRequestId = findHeader(headers, REQUEST_ID_HEADER);
    const requestId = explicitRequestId ?? options.requestId ?? config.requestId;
    if (explicitRequestId === undefined && requestId !== undefined) headers[REQUEST_ID_HEADER] = requestId;
    const mode: HttpCallMode = config.apiMock ? "mock" : "http";
    let response: Response | undefined;

    const logResult = (outcome: "ok" | "error", errorKind?: ApiErrorKind): void => {
      logHttpResult(config.logger, {
        upstream: upstream.name,
        method,
        path: normalizedPath,
        outcome,
        durationMs: Date.now() - startedAt,
        mode,
        ...(response === undefined ? {} : { status: response.status }),
        ...(requestId === undefined ? {} : { requestId }),
        ...(errorKind === undefined ? {} : { errorKind }),
      });
    };

    try {
      if (config.apiMock) {
        const key = `${method} ${normalizedPath}`;
        const handler = config.mockHandlers?.[key];
        if (!handler) {
          throw new ApiError(`API mock enabled but no handler registered for ${key}`, { kind: "mock", status: 503 });
        }
        let mocked: unknown;
        try {
          mocked = await handler({
            method,
            path: normalizedPath,
            query: options.query ?? {},
            headers,
            ...(options.body === undefined ? {} : { body: options.body }),
            ...(requestId === undefined ? {} : { requestId }),
          });
        } catch (error) {
          if (error instanceof ApiError) throw error;
          throw new ApiError(`API mock handler failed for ${key}`, { kind: "mock", status: 502, cause: error });
        }
        logResult("ok");
        return mocked as T;
      }

      const timeoutMs = options.timeoutMs ?? upstream.timeoutMs;
      const url = buildUrl(apiBaseUrl, normalizedPath, options.query);

      let data: unknown;
      let prefilledData = false;
      try {
        response = await client(url.toString(), {
          method,
          headers,
          ...(options.body === undefined ? {} : { json: options.body }),
          timeout: timeoutMs,
        });
      } catch (error) {
        if (error instanceof HTTPError) {
          response = error.response;
          data = error.data;
          prefilledData = true;
        } else if (isAbortLike(error)) {
          throw new ApiError(`Request to ${normalizedPath} timed out after ${timeoutMs}ms`, {
            kind: "timeout",
            status: 504,
            cause: error,
          });
        } else {
          throw new ApiError(`Network error requesting ${normalizedPath}`, {
            kind: "network",
            status: 502,
            cause: error,
          });
        }
      }

      if (response.status === 204) {
        logResult("ok");
        return undefined as T;
      }

      if (!prefilledData) {
        const contentType = response.headers.get("content-type") ?? "";
        const isJson = contentType.includes("application/json") || contentType.includes("+json");
        if (isJson) {
          try {
            data = await response.json();
          } catch (error) {
            if (response.ok) {
              throw new ApiError(`Invalid JSON response from ${normalizedPath}`, {
                kind: "parse",
                status: 502,
                cause: error,
              });
            }
          }
        }
      }

      if (!response.ok) {
        const problem = data !== undefined && isProblemDetails(data) ? data : undefined;
        throw new ApiError(problem?.title ?? `Request failed with status ${response.status}`, {
          kind: "http",
          status: response.status,
          ...(problem === undefined ? {} : { problem }),
        });
      }

      if (data === undefined) {
        throw new ApiError(`Expected JSON response from ${normalizedPath}`, { kind: "parse", status: 502 });
      }

      logResult("ok");
      return data as T;
    } catch (error) {
      const apiError =
        error instanceof ApiError
          ? error
          : new ApiError("Unexpected HTTP client failure", { kind: "network", status: 502, cause: error });
      logResult("error", apiError.kind);
      throw apiError;
    }
  }

  return {
    request,
    get: <T>(path: string, options: HttpRequestOptions = {}) => request<T>(path, { ...options, method: "GET" }),
  };
}
