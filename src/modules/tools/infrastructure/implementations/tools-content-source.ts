import { projectsConfig, projectsData } from "@/crosscutting/content";
import type { IToolsContentSource } from "../../application/ports";
import type { ToolsContent } from "../../domain/model";

/** 本地内容实现：把 himi-content 的 projects 配置与数据映射为领域模型。 */
export function createToolsContentSource(): IToolsContentSource {
  return {
    load(): ToolsContent {
      return {
        categories: projectsConfig.categories.map((category) => ({
          key: category.key,
          label: category.label,
          ...(category.icon === undefined ? {} : { icon: category.icon }),
        })),
        tools: projectsData.map((item) => ({
          key: item.key,
          title: item.title,
          summary: item.summary,
          category: item.category,
          phase: item.phase,
          technologies: item.technologies,
          ...(item.icon === undefined ? {} : { icon: item.icon }),
          ...(item.website === undefined ? {} : { website: item.website }),
          ...(item.year === undefined ? {} : { year: item.year }),
          featured: item.featured ?? false,
        })),
      };
    },
  };
}
