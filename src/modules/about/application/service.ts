import { getAboutDocument, renderDocumentMarkdown, skillsConfig, skillsData } from "@/crosscutting/content";
import { type Locale, type TranslationKey, translate } from "@/crosscutting/i18n";
import { groupSkills } from "../domain/skills";

const LEVEL_KEYS: Readonly<Record<string, TranslationKey>> = {
  beginner: "skills.level.beginner",
  intermediate: "skills.level.intermediate",
  advanced: "skills.level.advanced",
};

export interface SkillItemView {
  readonly name: string;
  readonly description: string;
  readonly levelLabel?: string;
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
  readonly groups: readonly SkillGroupView[];
}

export interface AboutPageData {
  readonly title: string;
  readonly html: string;
  readonly skills: AboutSkillsData;
}

/** 关于页数据装配：正文来自 `spec/about.md`（Markdown → 安全 HTML），技能清单来自 skills 配置与数据。 */
export function getAboutPageData(locale: Locale): AboutPageData {
  const html = renderDocumentMarkdown("spec/about.md", getAboutDocument());

  const groups: SkillGroupView[] = groupSkills(skillsConfig.categories, skillsData).map((group) => ({
    key: group.key,
    label: group.label,
    ...(group.icon === undefined ? {} : { icon: group.icon }),
    items: group.items.map((item) => {
      const key = item.level === undefined ? undefined : LEVEL_KEYS[item.level];
      const levelLabel = item.level === undefined ? undefined : key === undefined ? item.level : translate(locale, key);
      return {
        name: item.name,
        description: item.description,
        ...(levelLabel === undefined ? {} : { levelLabel }),
      };
    }),
  }));

  return {
    title: translate(locale, "about.title"),
    html,
    skills: {
      title: translate(locale, "about.skills.title"),
      description: translate(locale, "about.skills.description"),
      emptyLabel: translate(locale, "about.skills.empty"),
      groups,
    },
  };
}
