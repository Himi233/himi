import type { AboutContent } from "./model";

/**
 * 关于页内容来源端口。
 * 当前实现读取 himi-content 物化产物；将来可以替换为远程 CMS/API，而 application 无需改动。
 */
export interface AboutGateway {
  load(): AboutContent;
}
