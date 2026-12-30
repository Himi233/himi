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
}

const DEFAULT_TIMEOUT_MS = 8000;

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
 * - 仅基础设施层调用；
 * - 把非 2xx 响应映射为 ApiError（保留 ProblemDetails）；网络错误/超时/非法 JSON 分别归类；
 * - 不记录请求头/请求体/响应体，避免凭据与个人数据进入日志。
 */
export function createHttpClient(config: HttpClientConfig): HttpClient {
  const apiBaseUrl = config.apiBaseUrl.replace(/\/+$/, "");
  const fetchImpl = config.fetchImpl ?? fetch;
  const defaultTimeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;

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

    let body: string | undefined;
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.body);
    }

    const timeoutMs = options.timeoutMs ?? defaultTimeoutMs;
    const url = buildUrl(apiBaseUrl, normalizedPath, options.query);

    let response: Response;
    try {
      response = await fetchImpl(url, {
        method,
        headers,
        ...(body === undefined ? {} : { body }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      if (isAbortLike(error)) {
        throw new ApiError(`Request to ${normalizedPath} timed out after ${timeoutMs}ms`, {
          kind: "timeout",
          status: 504,
          cause: error,
        });
      }
      throw new ApiError(`Network error requesting ${normalizedPath}`, { kind: "network", status: 502, cause: error });
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get("content-type") ?? "";
    const isJson = contentType.includes("application/json") || contentType.includes("+json");
    let data: unknown;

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
