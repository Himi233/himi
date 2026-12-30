import ky, { HTTPError } from "ky";
import { AppError } from "@/crosscutting/error";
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
}

export interface HttpMockContext {
  readonly method: HttpMethod;
  readonly path: string;
  readonly query: Record<string, string | number | boolean | undefined>;
  readonly headers: Record<string, string>;
  readonly body?: unknown;
}

export type MockHandler = (context: HttpMockContext) => unknown | Promise<unknown>;

export interface HttpClient {
  request<T>(path: string, options?: HttpRequestOptions): Promise<T>;
  get<T>(path: string, options?: HttpRequestOptions): Promise<T>;
}

export interface HttpClientConfig {
  apiBaseUrl: string;
  /** 开发/测试用 API mock 开关（HIMI_API_MOCK）；开启后不发任何网络请求。 */
  apiMock?: boolean;
  /** mock 处理器表：键为 "METHOD /path"（不含 /api/v1 前缀时按调用原样匹配）。 */
  mockHandlers?: Record<string, MockHandler>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /** 仅幂等方法（GET/HEAD）失败时的重试次数；默认 2（由 ky 执行，POST/PUT/PATCH/DELETE 不重试）。 */
  retryLimit?: number;
}

const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_RETRY_LIMIT = 2;
const RETRYABLE_METHODS = ["get", "head"] as const;
const RETRYABLE_STATUS_CODES = [408, 429, 500, 502, 503, 504];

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

/**
 * 统一的 himi-api HTTP 客户端骨架（ARCH-04 / DEV-06）。
 * - 基于 ky（fetch 封装）；仅 shared/infrastructure/http 可直接 import ky，业务模块经 domain 端口 + infrastructure 适配器调用；
 * - 仅基础设施层调用；
 * - 把非 2xx 响应映射为 ApiError（保留 ProblemDetails）；网络错误/超时/非法 JSON 分别归类；
 * - 仅对 GET/HEAD 启用重试（默认 2 次；408/429/500/502/503/504 与网络错误；超时不重试）；
 * - 不记录请求头/请求体/响应体，避免凭据与个人数据进入日志。
 */
export function createHttpClient(config: HttpClientConfig): HttpClient {
  const apiBaseUrl = config.apiBaseUrl.replace(/\/+$/, "");
  const fetchImpl = config.fetchImpl ?? fetch;
  const defaultTimeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const client = ky.create({
    fetch: (request, init) => fetchImpl(request, init),
    throwHttpErrors: true,
    timeout: defaultTimeoutMs,
    totalTimeout: false,
    retry: {
      limit: config.retryLimit ?? DEFAULT_RETRY_LIMIT,
      methods: RETRYABLE_METHODS,
      statusCodes: RETRYABLE_STATUS_CODES,
    },
  });

  async function request<T>(path: string, options: HttpRequestOptions = {}): Promise<T> {
    const method: HttpMethod = options.method ?? "GET";
    const normalizedPath = normalizePath(path);
    const headers: Record<string, string> = { Accept: "application/json", ...(options.headers ?? {}) };

    if (config.apiMock) {
      const key = `${method} ${normalizedPath}`;
      const handler = config.mockHandlers?.[key];
      if (!handler) {
        throw new ApiError(`API mock enabled but no handler registered for ${key}`, { kind: "mock", status: 503 });
      }
      const mocked = await handler({
        method,
        path: normalizedPath,
        query: options.query ?? {},
        headers,
        ...(options.body === undefined ? {} : { body: options.body }),
      });
      return mocked as T;
    }

    const timeoutMs = options.timeoutMs ?? defaultTimeoutMs;
    const url = buildUrl(apiBaseUrl, normalizedPath, options.query);

    let response: Response;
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

    return data as T;
  }

  return {
    request,
    get: <T>(path: string, options: HttpRequestOptions = {}) => request<T>(path, { ...options, method: "GET" }),
  };
}
