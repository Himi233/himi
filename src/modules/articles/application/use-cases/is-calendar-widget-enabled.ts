import type { SidebarConfigSource } from "../ports";

export interface IsCalendarWidgetEnabledDependencies {
  readonly sidebarConfigSource: SidebarConfigSource;
}

export function createIsCalendarWidgetEnabled({ sidebarConfigSource }: IsCalendarWidgetEnabledDependencies) {
  return (): boolean => sidebarConfigSource.isCalendarWidgetEnabled();
}

export type IsCalendarWidgetEnabled = ReturnType<typeof createIsCalendarWidgetEnabled>;
