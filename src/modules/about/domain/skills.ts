import type { CategoryConfig, SkillItem } from "@/crosscutting/content";

export interface SkillGroup {
  readonly key: string;
  readonly label: string;
  readonly icon?: string;
  readonly items: readonly SkillItem[];
}

/**
 * 按配置中的分类顺序对技能分组；空分类不输出。
 * 同步校验已保证每条技能的 category 都存在于 skills.yaml 的 categories 中。
 */
export function groupSkills(categories: readonly CategoryConfig[], items: readonly SkillItem[]): readonly SkillGroup[] {
  const groups: SkillGroup[] = categories.map((category) => ({
    key: category.key,
    label: category.label,
    ...(category.icon === undefined ? {} : { icon: category.icon }),
    items: items.filter((item) => item.category === category.key),
  }));
  return groups.filter((group) => group.items.length > 0);
}
