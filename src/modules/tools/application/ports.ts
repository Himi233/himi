import type { ToolsContent } from "../domain/model";

/** 工具页内容来源端口。 */
export interface IToolsContentSource {
  load(): ToolsContent;
}
