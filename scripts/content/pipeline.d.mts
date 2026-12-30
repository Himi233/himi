export const DEFAULT_CONTENT_DIR: string;
export const CONFIG_SOURCES: Readonly<Record<"site" | "profile" | "projects" | "skills" | "music", string>>;
export const FOOTER_SOURCE: string;
export const DATA_SOURCES: readonly { file: string; exportName: string; key: string; kind: string }[];
export const REQUIRED_DOCUMENT: string;

export class ContentSyncError extends Error {
  readonly issues: string[];
  constructor(issues: string[]);
}

export interface ContentPipelineManifest {
  schemaVersion: number;
  source: string;
  sourceDigest: string;
  counts: Record<string, number>;
  configFiles: string[];
  dataFiles: string[];
  publicFiles: string[];
}

export interface ContentPipelineResult {
  generatedFiles: Map<string, string>;
  publicFiles: Map<string, Buffer>;
  manifest: ContentPipelineManifest;
}

export function listFiles(dir: string): string[];
export function buildContent(contentDir: string): Promise<ContentPipelineResult>;
