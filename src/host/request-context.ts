import type { Logger } from "@/crosscutting/logger";

/** 一次请求的显式上下文；不得缓存到模块级或启动期单例中。 */
export interface RequestContext {
  readonly requestId: string;
  readonly logger: Logger;
}

/** 在启动 logger 外附加本请求的 requestId，不修改共享 logger 实例。 */
export function createRequestContext(requestId: string, logger: Logger): RequestContext {
  const withRequestId = (emit: Logger["info"]): Logger["info"] => {
    return (message, meta) => emit(message, { ...(meta === undefined ? {} : meta), requestId });
  };

  return {
    requestId,
    logger: {
      debug: withRequestId(logger.debug),
      info: withRequestId(logger.info),
      warn: withRequestId(logger.warn),
      error: withRequestId(logger.error),
    },
  };
}
