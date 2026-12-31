import { AppError } from "@/crosscutting/error";

export interface AppConfig {
  readonly nodeEnv: string;
  readonly host: string;
  readonly port: number;
  readonly apiBaseUrl: string;
  readonly apiMock: boolean;
}

const DEFAULT_API_BASE_URL = "http://127.0.0.1:8080";
const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_PORT = 4321;

function configError(message: string, cause?: unknown): AppError {
  return new AppError(message, { code: "CONFIG_INVALID", status: 500, expose: false, cause });
}

function parseBoolean(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = raw.trim().toLowerCase();
  if (["true", "1", "yes", "on"].includes(value)) return true;
  if (["false", "0", "no", "off"].includes(value)) return false;
  throw configError(`Invalid boolean value: ${raw}`);
}

/**
 * 读取运行时配置（每次调用从 env 读取，不依赖构建期注入；便于容器运行时覆盖）。
 * 生产环境强制只监听回环地址 127.0.0.1（PRD 部署约定）。
 */
export function loadConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const nodeEnv = env.NODE_ENV?.trim() || "development";
  const host = env.HOST?.trim() || DEFAULT_HOST;

  const portRaw = env.PORT?.trim() || String(DEFAULT_PORT);
  const port = Number(portRaw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw configError(`Invalid PORT: ${portRaw}`);
  }

  const apiBaseUrlRaw = env.HIMI_API_BASE_URL?.trim() || DEFAULT_API_BASE_URL;
  let apiBaseUrl: string;
  try {
    const parsed = new URL(apiBaseUrlRaw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("only http/https allowed");
    }
    apiBaseUrl = apiBaseUrlRaw.replace(/\/+$/, "");
  } catch (error) {
    throw configError("Invalid HIMI_API_BASE_URL", error);
  }

  if (nodeEnv === "production" && host !== "127.0.0.1") {
    throw configError(
      "In production HOST must be 127.0.0.1 (bind the Node service to loopback behind a reverse proxy)",
    );
  }

  return {
    nodeEnv,
    host,
    port,
    apiBaseUrl,
    apiMock: parseBoolean(env.HIMI_API_MOCK, false),
  };
}
