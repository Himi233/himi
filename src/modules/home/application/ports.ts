import type { HomeContent } from "../domain/model";

/** 首页内容来源端口。 */
export interface IHomeContentSource {
  load(): HomeContent;
}
