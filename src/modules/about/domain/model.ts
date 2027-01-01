/** 关于页领域模型：与内容仓库的存储结构解耦，由 infrastructure 负责映射。 */
export const SKILL_LEVELS = ["beginner", "intermediate", "advanced", "expert"] as const;

export type SkillLevel = (typeof SKILL_LEVELS)[number];

export interface SkillCategory {
  readonly key: string;
  readonly label: string;
  readonly icon?: string;
}

export interface Skill {
  readonly name: string;
  readonly description: string;
  readonly icon: string;
  readonly category: string;
  /** 保留未知值，展示时回退到原文，避免内容新增等级时页面崩溃。 */
  readonly level?: string;
}

export interface AboutDocument {
  readonly path: string;
  /** 已由基础设施完成安全渲染的 HTML；应用层不接触内容存储或 Markdown 渲染器。 */
  readonly html: string;
}

export interface AboutContent {
  readonly document: AboutDocument;
  readonly categories: readonly SkillCategory[];
  readonly skills: readonly Skill[];
}
