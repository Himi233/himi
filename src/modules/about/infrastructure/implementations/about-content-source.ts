import { getAboutDocument, renderDocumentMarkdown, skillsConfig, skillsData } from "@/crosscutting/content";
import type { IAboutContentSource } from "../../application/ports";
import type { AboutContent } from "../../domain/model";

/** 本地内容实现：把 himi-content 物化产物映射为领域模型（含 Markdown 安全渲染）。 */
export function createAboutContentSource(): IAboutContentSource {
  return {
    load(): AboutContent {
      const documentPath = "spec/about.md";
      return {
        document: {
          path: documentPath,
          html: renderDocumentMarkdown(documentPath, getAboutDocument()),
        },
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
