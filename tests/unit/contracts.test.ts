import { describe, expect, expectTypeOf, it } from "vitest";
import { API_PATHS, type HealthResponse, type Pagination, type ProblemDetails } from "@/shared/contracts";

describe("shared contracts", () => {
  it("propagates the item type through Pagination<T>", () => {
    const page: Pagination<{ id: string }> = {
      items: [{ id: "a" }],
      page: 1,
      pageSize: 20,
      total: 1,
      totalPages: 1,
    };
    expectTypeOf(page.items).toEqualTypeOf<readonly { id: string }[]>();
    expectTypeOf(page).toEqualTypeOf<Pagination<{ id: string }>>();
    expectTypeOf<Pagination>().toEqualTypeOf<Pagination<unknown>>();
  });

  it("exposes the confirmed common response types and API paths", () => {
    expectTypeOf<HealthResponse>().toExtend<{ readonly status: "ok"; readonly timestamp: string }>();
    expectTypeOf<ProblemDetails>().toExtend<{ readonly status?: number; readonly traceId?: string }>();
    expect(API_PATHS.systemPing).toBe("/api/v1/system/ping");
  });
});
