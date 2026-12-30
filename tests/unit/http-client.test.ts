import { describe, expect, it, vi } from "vitest";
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
});
