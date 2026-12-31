import { renderDocumentMarkdown } from "@/crosscutting/content";
import { type Locale, type TranslationKey, translate } from "@/crosscutting/i18n";
import { type AboutContent, SKILL_LEVELS } from "../domain/model";
import type { AboutGateway } from "../domain/ports";
import { groupSkills } from "../domain/skills";

const LEVEL_KEYS: Readonly<Record<string, TranslationKey>> = {
  beginner: "skillLevelBeginner",
  intermediate: "skillLevelIntermediate",
  advanced: "skillLevelAdvanced",
  expert: "skillLevelExpert",
};

export interface SkillItemView {
  readonly name: string;
  readonly description: string;
  readonly icon?: string;
  readonly category: string;
  readonly level?: string;
  readonly levelValue?: number;
  readonly levelLabel?: string;
}

export interface SkillCategoryView {
  readonly key: string;
  readonly label: string;
  readonly icon?: string;
}

export interface SkillGroupView {
  readonly key: string;
  readonly label: string;
  readonly icon?: string;
  readonly items: readonly SkillItemView[];
}

export interface AboutSkillsData {
  readonly title: string;
  readonly description: string;
  readonly emptyLabel: string;
  readonly countLabel: string;
  readonly categoriesLabel: string;
  readonly levelLabel: string;
  readonly categories: readonly SkillCategoryView[];
  readonly items: readonly SkillItemView[];
  readonly groups: readonly SkillGroupView[];
}

export interface AboutPageData {
  readonly title: string;
  readonly description: string;
  readonly html: string;
  readonly skills: AboutSkillsData;
}

/** 关于页用例服务：内容读取经注入的 AboutGateway，这里只做投影、分组与本地化。 */
export function createAboutService(gateway: AboutGateway) {
  function getAboutPage(locale: Locale): AboutPageData {
    const content: AboutContent = gateway.load();
    const html = renderDocumentMarkdown(content.document.path, content.document.markdown);
    const categories = content.categories.map((category) => ({
      key: category.key,
      label: category.label,
      ...(category.icon === undefined ? {} : { icon: category.icon }),
    }));
    const items = content.skills.map((item) => {
      const key = item.level === undefined ? undefined : LEVEL_KEYS[item.level];
      const levelLabel = item.level === undefined ? undefined : key === undefined ? item.level : translate(locale, key);
      const levelIndex =
        item.level === undefined ? -1 : SKILL_LEVELS.indexOf(item.level as (typeof SKILL_LEVELS)[number]);
      return {
        name: item.name,
        description: item.description,
        icon: item.icon,
        category: item.category,
        ...(item.level === undefined ? {} : { level: item.level }),
        ...(levelIndex < 0 ? {} : { levelValue: levelIndex + 1 }),
        ...(levelLabel === undefined ? {} : { levelLabel }),
      };
    });
    const groups: SkillGroupView[] = groupSkills(categories, items).map((group) => ({
      key: group.key,
      label: group.label,
      ...(group.icon === undefined ? {} : { icon: group.icon }),
      items: group.items,
    }));

    return {
      title: translate(locale, "about.title"),
      description: translate(locale, "about.title"),
      html,
      skills: {
        title: translate(locale, "about.skills.title"),
        description: translate(locale, "about.skills.description"),
        emptyLabel: translate(locale, "about.skills.empty"),
        countLabel: translate(locale, "skillsCounts"),
        categoriesLabel: translate(locale, "skillCategories"),
        levelLabel: translate(locale, "skillLevel"),
        categories,
        items,
        groups,
      },
    };
  }

  return { getAboutPage };
}

export type AboutService = ReturnType<typeof createAboutService>;
