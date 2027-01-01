/** 侧栏展示配置端口：应用层只询问日历 widget 是否启用，不读取壳层配置模块。 */
export interface ISidebarConfigSource {
  isCalendarWidgetEnabled(): boolean;
}
