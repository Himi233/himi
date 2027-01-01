import type { ISidebarConfigSource } from "../ports";

export interface IsCalendarWidgetEnabledDependencies {
  readonly sidebarConfigSource: ISidebarConfigSource;
}

export function createIsCalendarWidgetEnabled({ sidebarConfigSource }: IsCalendarWidgetEnabledDependencies) {
  return (): boolean => sidebarConfigSource.isCalendarWidgetEnabled();
}

export type IsCalendarWidgetEnabled = ReturnType<typeof createIsCalendarWidgetEnabled>;
