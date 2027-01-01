export interface ToolCategory {
  readonly key: string;
  readonly label: string;
  readonly icon?: string;
}

export interface ToolItem {
  readonly key: string;
  readonly title: string;
  readonly summary: string;
  readonly category: string;
  readonly phase: string;
  readonly technologies: readonly string[];
  readonly icon?: string;
  readonly website?: string;
  readonly featured: boolean;
  readonly year?: string;
}

/** 工具页内容模型：与 himi-content 的 projects 配置/数据结构解耦。 */
export interface ToolsContent {
  readonly categories: readonly ToolCategory[];
  readonly tools: readonly ToolItem[];
}
