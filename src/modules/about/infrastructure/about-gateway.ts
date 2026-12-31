import { getAboutDocument, skillsConfig, skillsData } from "@/crosscutting/content";
import type { AboutContent } from "../domain/model";
import type { AboutGateway } from "../domain/ports";

/**
 * 静态内容适配器：把 himi-content 物化产物映射为领域模型。
 * 这是本模块唯一接触内容存储的位置；替换内容来源时只改这里。
 */
export function createAboutGateway(): AboutGateway {
  return {
    load(): AboutContent {
      return {
        document: { path: "spec/about.md", markdown: getAboutDocument() },
        categories: skillsConfig.categories.map((category) => ({
          key: category.key,
          label: category.label,
          ...(category.icon === undefined ? {} : { icon: category.icon }),
        })),
        skills: skillsData.map((item) => ({
          name: item.name,
          description: item.description,
          icon: item.icon,
          category: item.category,
          ...(item.level === undefined ? {} : { level: item.level }),
        })),
      };
    },
  };
}
