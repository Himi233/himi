export interface AppErrorOptions {
  /** 稳定错误码（日志/排查用，不作为面向用户的文案）。 */
  readonly code: string;
  /** 建议的 HTTP 状态码（仅由错误边界/路由处理器决定是否下发，不直接透给浏览器）。 */
  readonly status: number;
  /** 是否允许把 message 作为安全文案返回给浏览器；默认 false。 */
  readonly expose?: boolean;
  readonly cause?: unknown;
}

/**
 * 应用层统一错误。message 只用于服务端日志/排查；
 * 面向浏览器的文案必须使用固定 i18n 文案（错误页），不直接输出 message。
 */
export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly expose: boolean;

  constructor(message: string, options: AppErrorOptions) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = "AppError";
    this.code = options.code;
    this.status = options.status;
    this.expose = options.expose ?? false;
  }
}
