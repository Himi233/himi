import { describe, expect, it } from "vitest";
import { loadConfig } from "@/crosscutting/config";

describe("loadConfig", () => {
  it("uses safe defaults when env is empty", () => {
    const config = loadConfig({});
    expect(config.nodeEnv).toBe("development");
    expect(config.host).toBe("127.0.0.1");
    expect(config.port).toBe(4321);
    expect(config.apiBaseUrl).toBe("http://127.0.0.1:8080");
    expect(config.apiMock).toBe(false);
  });

  it("parses overrides and strips trailing slashes from the API base URL", () => {
    const config = loadConfig({
      NODE_ENV: "production",
      HOST: "127.0.0.1",
      PORT: "5000",
      HIMI_API_BASE_URL: "http://127.0.0.1:8080///",
      HIMI_API_MOCK: "true",
    });
    expect(config.nodeEnv).toBe("production");
    expect(config.port).toBe(5000);
    expect(config.apiBaseUrl).toBe("http://127.0.0.1:8080");
    expect(config.apiMock).toBe(true);
  });

  it.each(["0", "65536", "abc", "1.5"])("rejects invalid PORT %s", (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow(/Invalid PORT/);
  });

  it("rejects a non-loopback HOST in production", () => {
    expect(() => loadConfig({ NODE_ENV: "production", HOST: "0.0.0.0" })).toThrow(/127\.0\.0\.1/);
  });

  it("rejects invalid API base URLs and boolean flags", () => {
    expect(() => loadConfig({ HIMI_API_BASE_URL: "ftp://example.test" })).toThrow(/HIMI_API_BASE_URL/);
    expect(() => loadConfig({ HIMI_API_MOCK: "maybe" })).toThrow(/Invalid boolean/);
  });
});
