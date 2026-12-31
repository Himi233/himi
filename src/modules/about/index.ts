import { type AboutService, createAboutService } from "./application/service";
import { createAboutGateway } from "./infrastructure/about-gateway";

/** 模块公开装配出口：实例化端口实现并通过构造函数注入 application。 */
export function createAboutModule(): AboutService {
  return createAboutService(createAboutGateway());
}

export type { AboutService } from "./application/service";
