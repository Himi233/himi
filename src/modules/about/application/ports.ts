import type { AboutContent } from "../domain/model";

/** 关于页内容来源端口：读取并映射内容源是基础设施实现，用例只依赖此能力。 */
export interface IAboutContentSource {
  load(): AboutContent;
}
