import type { ISidebarConfigSource } from "./application/ports";
import { createGetArticlesPage, type GetArticlesPage } from "./application/use-cases/get-articles-page";
import { createGetCalendarData } from "./application/use-cases/get-calendar-data";
import { createIsCalendarWidgetEnabled } from "./application/use-cases/is-calendar-widget-enabled";
import { createSidebarConfigSource } from "./infrastructure/implementations/sidebar-config-source";

export interface ArticlesModuleOverrides {
  readonly getArticlesPage?: GetArticlesPage;
  readonly sidebarConfigSource?: ISidebarConfigSource;
}

export interface ArticlesModule {
  readonly getArticlesPage: GetArticlesPage;
  readonly getCalendarData: ReturnType<typeof createGetCalendarData>;
  readonly isCalendarWidgetEnabled: ReturnType<typeof createIsCalendarWidgetEnabled>;
}

export function createArticlesModule(overrides: ArticlesModuleOverrides = {}): ArticlesModule {
  const getArticlesPage = overrides.getArticlesPage ?? createGetArticlesPage();
  const sidebarConfigSource = overrides.sidebarConfigSource ?? createSidebarConfigSource();
  return {
    getArticlesPage,
    getCalendarData: createGetCalendarData({ getArticlesPage }),
    isCalendarWidgetEnabled: createIsCalendarWidgetEnabled({ sidebarConfigSource }),
  };
}

export type { ISidebarConfigSource } from "./application/ports";
export type { ArticlesPageData, GetArticlesPage } from "./application/use-cases/get-articles-page";
export type { CalendarData, CalendarPost, GetCalendarData } from "./application/use-cases/get-calendar-data";
export { CALENDAR_DATA_NAME } from "./domain/types";
