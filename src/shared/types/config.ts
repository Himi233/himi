/**
 * 过渡兼容出口：站点配置类型已迁至 `crosscutting/site/types.ts`。
 * 旧主题代码可继续从此路径导入；新分层直接引用新目录。
 */
export * from "../../crosscutting/site/types.ts";
export type { PermalinkConfig } from "./permalinkConfig.ts";
