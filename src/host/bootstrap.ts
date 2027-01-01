import { createApplication, type Services } from "./application";

let application: Services | undefined;

/** 启动期单例：模块级只装配一次；配置与 HttpClient 随进程生命周期复用。 */
export function getApplication(): Services {
  if (application === undefined) {
    application = createApplication(process.env);
  }
  return application;
}
