import { sidebarPresentation } from "@/crosscutting/site/shell-config";
import type { ISidebarConfigSource } from "../../application/ports";

/** 本地壳层配置实现：仅回答日历 widget 是否启用，不把配置结构泄漏给应用层。 */
export function createSidebarConfigSource(): ISidebarConfigSource {
  return {
    isCalendarWidgetEnabled(): boolean {
      return (
        sidebarPresentation.enable &&
        sidebarPresentation.components.some((widget) => widget.type === "calendar" && widget.enable)
      );
    },
  };
}
