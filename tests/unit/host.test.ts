import { describe, expect, it } from "vitest";
import type { Logger } from "@/crosscutting/logger";
import { createApplication } from "@/host/application";
import { getApplication } from "@/host/bootstrap";
import { createRequestContext } from "@/host/request-context";

describe("host composition and request context", () => {
  it("assembles every module once in the composition root", () => {
    const services = createApplication({});
    expect(services.about).toBe(services.about);
    expect(services.articles).toBe(services.articles);
    expect(services.home).toBe(services.home);
    expect(services.system).toBe(services.system);
    expect(services.tools).toBe(services.tools);
    expect(services.system.getHealth()).toEqual({
      status: "ok",
      timestamp: expect.any(String),
    });
  });

  it("reuses the startup application singleton across requests", () => {
    expect(getApplication()).toBe(getApplication());
    expect(getApplication()).not.toBe(createApplication({}));
  });

  it("adds requestId to request-scoped logs without mutating the startup logger", () => {
    const entries: Array<{ level: string; message: string; meta?: Record<string, unknown> }> = [];
    const logger: Logger = {
      debug: (message, meta) => entries.push({ level: "debug", message, ...(meta === undefined ? {} : { meta }) }),
      info: (message, meta) => entries.push({ level: "info", message, ...(meta === undefined ? {} : { meta }) }),
      warn: (message, meta) => entries.push({ level: "warn", message, ...(meta === undefined ? {} : { meta }) }),
      error: (message, meta) => entries.push({ level: "error", message, ...(meta === undefined ? {} : { meta }) }),
    };

    const context = createRequestContext("req-test-1", logger);
    context.logger.info("request handled", { path: "/" });
    expect(context.requestId).toBe("req-test-1");
    expect(entries).toEqual([
      { level: "info", message: "request handled", meta: { path: "/", requestId: "req-test-1" } },
    ]);

    logger.info("startup message");
    expect(entries.at(-1)).toEqual({ level: "info", message: "startup message" });
  });
});
