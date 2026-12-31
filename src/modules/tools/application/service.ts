import { projectsConfig, projectsData } from "@/crosscutting/content";
import { type Locale, translate } from "@/crosscutting/i18n";

export interface ToolCategoryView {
  readonly key: string;
  readonly label: string;
  readonly icon?: string;
  readonly count: number;
}

export interface ToolView {
  readonly key: string;
  readonly title: string;
  readonly summary: string;
  readonly category: string;
  readonly categoryLabel: string;
  readonly phase: string;
  readonly phaseLabel: string;
  readonly technologies: readonly string[];
  readonly icon?: string;
  readonly website?: string;
  readonly featured: boolean;
  readonly year?: string;
}

export interface ToolsPageData {
  readonly title: string;
  readonly description: string;
  readonly filterLabel: string;
  readonly filterAllLabel: string;
  readonly searchLabel: string;
  readonly searchPlaceholder: string;
  readonly clearLabel: string;
  readonly noResultsLabel: string;
  readonly countLabel: string;
  readonly featuredLabel: string;
  readonly visitLabel: string;
  readonly emptyLabel: string;
  readonly categories: readonly ToolCategoryView[];
  readonly tools: readonly ToolView[];
}

/** 工具页数据装配（读取 himi-content 的 projects 配置与数据，显示名统一为“工具”）。 */
export function getToolsPageData(locale: Locale): ToolsPageData {
  const categoryLabels = new Map(projectsConfig.categories.map((category) => [category.key, category.label]));
  const categories: ToolCategoryView[] = projectsConfig.categories.map((category) => ({
    key: category.key,
    label: category.label,
    ...(category.icon === undefined ? {} : { icon: category.icon }),
    count: projectsData.filter((item) => item.category === category.key).length,
  }));

  const tools: ToolView[] = projectsData.map((item) => ({
    key: item.key,
    title: item.title,
    summary: item.summary,
    category: item.category,
    categoryLabel: categoryLabels.get(item.category) ?? item.category,
    phase: item.phase,
    phaseLabel: item.phase === "building" ? translate(locale, "tools.phase.building") : item.phase,
    technologies: item.technologies,
    ...(item.icon === undefined ? {} : { icon: item.icon }),
    ...(item.website === undefined ? {} : { website: item.website }),
    ...(item.year === undefined ? {} : { year: item.year }),
    featured: item.featured ?? false,
  }));

  return {
    title: translate(locale, "tools.title"),
    description: translate(locale, "tools.description"),
    filterLabel: translate(locale, "tools.filterLabel"),
    filterAllLabel: translate(locale, "tools.filterAll"),
    searchLabel: translate(locale, "tools.searchLabel"),
    searchPlaceholder: translate(locale, "tools.searchPlaceholder"),
    clearLabel: translate(locale, "tools.clear"),
    noResultsLabel: translate(locale, "tools.noResults"),
    countLabel: translate(locale, "tools.count"),
    featuredLabel: translate(locale, "tools.featured"),
    visitLabel: translate(locale, "tools.visit"),
    emptyLabel: translate(locale, "tools.empty"),
    categories,
    tools,
  };
}
