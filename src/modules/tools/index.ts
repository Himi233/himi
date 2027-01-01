import type { IToolsContentSource } from "./application/ports";
import { createGetToolsPage } from "./application/use-cases/get-tools-page";
import { createToolsContentSource } from "./infrastructure/implementations/tools-content-source";

export interface ToolsModuleOverrides {
  readonly toolsContentSource?: IToolsContentSource;
}

export interface ToolsModule {
  readonly getToolsPage: ReturnType<typeof createGetToolsPage>;
}

export function createToolsModule(overrides: ToolsModuleOverrides = {}): ToolsModule {
  const toolsContentSource = overrides.toolsContentSource ?? createToolsContentSource();
  return { getToolsPage: createGetToolsPage({ toolsContentSource }) };
}

export type { IToolsContentSource } from "./application/ports";
export type { GetToolsPage, ToolsPageData, ToolView } from "./application/use-cases/get-tools-page";
