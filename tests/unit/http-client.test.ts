import { describe, expect, it, vi } from "vitest";
import { createLogger, type Logger } from "@/crosscutting/logger";
import { ApiError, createHttpClient } from "@/shared/infrastructure/http/client";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

describe("createHttpClient", () => {
  it("sends JSON requests through ky with query params and returns parsed data", async () => {
    let capturedBody = "";
    const fetchImpl = vi.fn(async (request: Request) => {
      capturedBody = await request.text();
      return jsonResponse({ ok: true });
    });
    const client = createHttpClient({
      apiBaseUrl: "http://api.test/",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const result = await client.request<{ ok: boolean }>("/api/v1/demo", {
      method: "POST",
      query: { page: 2, flag: true, ignored: undefined },
      headers: { Cookie: "sid=demo-cookie" },
      body: { name: "x" },
    });

    expect(result).toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const request = fetchImpl.mock.calls[0]?.[0] as Request;
    expect(request.url).toBe("http://api.test/api/v1/demo?page=2&flag=true");
    expect(request.method).toBe("POST");
    expect(request.headers.get("accept")).toBe("application/json");
    expect(request.headers.get("content-type")).toBe("application/json");
    expect(request.headers.get("cookie")).toBe("sid=demo-cookie");
    expect(capturedBody).toBe(JSON.stringify({ name: "x" }));
  });

  it("maps ProblemDetails responses to ApiError(http) and keeps traceId", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(
        { title: "Validation failed", status: 400, traceId: "trace-1", errors: { email: ["invalid"] } },
        400,
      ),
    );
    const client = createHttpClient({
      apiBaseUrl: "http://api.test",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryLimit: 0,
    });

    await expect(client.get("/api/v1/demo")).rejects.toMatchObject({ kind: "http", status: 400 });

    try {
      await client.get("/api/v1/demo");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      if (error instanceof ApiError) {
        expect(error.problem?.traceId).toBe("trace-1");
        expect(error.expose).toBe(false);
      }
    }
  });

  it("retries only idempotent GET/HEAD requests on retryable statuses", async () => {
    let getCalls = 0;
    const getFetch = vi.fn(async () => {
      getCalls += 1;
      return getCalls === 1 ? jsonResponse({ title: "busy" }, 503) : jsonResponse({ ok: true });
    });
    const getClient = createHttpClient({
      apiBaseUrl: "http://api.test",
      fetchImpl: getFetch as unknown as typeof fetch,
      retryLimit: 1,
    });
    await expect(getClient.get("/api/v1/demo")).resolves.toEqual({ ok: true });
    expect(getFetch).toHaveBeenCalledTimes(2);

    const postFetch = vi.fn(async () => jsonResponse({ title: "busy" }, 503));
    const postClient = createHttpClient({
      apiBaseUrl: "http://api.test",
      fetchImpl: postFetch as unknown as typeof fetch,
      retryLimit: 2,
    });
    await expect(postClient.request("/api/v1/demo", { method: "POST", body: { name: "x" } })).rejects.toMatchObject({
      kind: "http",
      status: 503,
    });
    expect(postFetch).toHaveBeenCalledTimes(1);
  });

  it("classifies network failures and timeouts", async () => {
    const networkClient = createHttpClient({
      apiBaseUrl: "http://api.test",
      fetchImpl: vi.fn(async () => {
        throw new TypeError("fetch failed");
      }) as unknown as typeof fetch,
      retryLimit: 0,
    });
    await expect(networkClient.get("/api/v1/demo")).rejects.toMatchObject({ kind: "network", status: 502 });

    const timeoutClient = createHttpClient({
      apiBaseUrl: "http://api.test",
      fetchImpl: vi.fn(async () => {
        const error = new Error("The operation timed out");
        error.name = "TimeoutError";
        throw error;
      }) as unknown as typeof fetch,
      retryLimit: 0,
    });
    await expect(timeoutClient.get("/api/v1/demo")).rejects.toMatchObject({ kind: "timeout", status: 504 });
  });

  it("returns undefined for 204 and flags invalid JSON on success", async () => {
    const noContentClient = createHttpClient({
      apiBaseUrl: "http://api.test",
      fetchImpl: vi.fn(async () => new Response(null, { status: 204 })) as unknown as typeof fetch,
    });
    await expect(noContentClient.get("/api/v1/demo")).resolves.toBeUndefined();

    const badJsonClient = createHttpClient({
      apiBaseUrl: "http://api.test",
      fetchImpl: vi.fn(
        async () => new Response("not json", { status: 200, headers: { "content-type": "application/json" } }),
      ) as unknown as typeof fetch,
    });
    await expect(badJsonClient.get("/api/v1/demo")).rejects.toMatchObject({ kind: "parse", status: 502 });
  });

  it("uses mock handlers without touching the network in apiMock mode", async () => {
    const fetchImpl = vi.fn();
    const client = createHttpClient({
      apiBaseUrl: "http://api.test",
      apiMock: true,
      mockHandlers: {
        "GET /api/v1/demo": ({ path, query }) => ({ path, page: query.page }),
      },
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(client.get("/api/v1/demo", { query: { page: 3 } })).resolves.toEqual({
      path: "/api/v1/demo",
      page: 3,
    });
    await expect(client.get("/api/v1/missing")).rejects.toMatchObject({ kind: "mock", status: 503 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("propagates request IDs and applies per-upstream retry policy", async () => {
    let calls = 0;
    const expectedRequestIds = ["bff-request-1", "bff-request-1", "explicit-header", "client-default"];
    const fetchImpl = vi.fn(async (request: Request) => {
      const requestIndex = calls;
      calls += 1;
      expect(request.headers.get("x-request-id")).toBe(expectedRequestIds[requestIndex]);
      return requestIndex === 0 ? jsonResponse({ title: "busy" }, 418) : jsonResponse({ ok: true });
    });
    const client = createHttpClient({
      apiBaseUrl: "http://api.test",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      requestId: "client-default",
      upstream: { name: "catalog", retryLimit: 1, retryableStatusCodes: [418] },
    });

    await expect(client.get("/api/v1/demo", { requestId: "bff-request-1" })).resolves.toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    await client.get("/api/v1/demo", { headers: { "x-request-id": "explicit-header" } });
    const explicitRequest = fetchImpl.mock.calls[2]?.[0] as Request;
    expect(explicitRequest.headers.get("x-request-id")).toBe("explicit-header");

    await client.get("/api/v1/demo");
    const defaultRequest = fetchImpl.mock.calls[3]?.[0] as Request;
    expect(defaultRequest.headers.get("x-request-id")).toBe("client-default");
  });

  it("passes request IDs to mock handlers without network access", async () => {
    const fetchImpl = vi.fn();
    const client = createHttpClient({
      apiBaseUrl: "http://api.test",
      apiMock: true,
      requestId: "bff-mock-1",
      mockHandlers: {
        "GET /api/v1/demo": ({ requestId, headers }) => ({ requestId, header: headers["X-Request-Id"] }),
      },
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(client.get("/api/v1/demo")).resolves.toEqual({ requestId: "bff-mock-1", header: "bff-mock-1" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("logs redacted structured results without headers, query, body or credentials", async () => {
    const lines: string[] = [];
    const logger: Logger = createLogger({ level: "debug", write: (line) => lines.push(line) });
    const fetchImpl = vi.fn(async () => jsonResponse({ ok: true }));
    const client = createHttpClient({
      apiBaseUrl: "http://api.test",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      requestId: "req-log",
      upstream: { name: "catalog" },
      logger,
    });

    await client.get("/api/v1/demo", {
      query: { token: "secret-query" },
      headers: { Authorization: "Bearer secret-token", Cookie: "sid=secret-cookie" },
    });

    expect(lines).toHaveLength(1);
    const entry = JSON.parse(lines[0] ?? "{}") as {
      message: string;
      meta: Record<string, unknown>;
    };
    expect(entry.message).toBe("http request completed");
    expect(entry.meta).toMatchObject({
      requestId: "req-log",
      upstream: "catalog",
      method: "GET",
      path: "/api/v1/demo",
      status: 200,
      outcome: "ok",
      mode: "http",
    });
    expect(entry.meta.durationMs).toEqual(expect.any(Number));
    expect(Object.keys(entry.meta).sort()).toEqual([
      "durationMs",
      "method",
      "mode",
      "outcome",
      "path",
      "requestId",
      "status",
      "upstream",
    ]);
    expect(lines[0]).not.toContain("secret");
    expect(lines[0]).not.toContain("Bearer");
  });

  it("logs failed requests with status and error kind but no response body", async () => {
    const lines: string[] = [];
    const logger: Logger = createLogger({ level: "debug", write: (line) => lines.push(line) });
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ title: "Upstream failed", detail: "secret-detail", traceId: "trace-9" }, 503),
    );
    const client = createHttpClient({
      apiBaseUrl: "http://api.test",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      upstream: { name: "catalog", retryLimit: 0 },
      logger,
    });

    await expect(client.get("/api/v1/demo")).rejects.toMatchObject({ kind: "http", status: 503 });

    expect(lines).toHaveLength(1);
    const entry = JSON.parse(lines[0] ?? "{}") as { level: string; meta: Record<string, unknown> };
    expect(entry.level).toBe("error");
    expect(entry.meta).toMatchObject({ upstream: "catalog", status: 503, outcome: "error", errorKind: "http" });
    expect(lines[0]).not.toContain("secret-detail");
    expect(lines[0]).not.toContain("trace-9");
  });
});
