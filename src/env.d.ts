/// <reference types="astro/client" />

declare module "virtual:himi-icons" {
  export const localIconCollections: unknown[];
}

declare module "subset-font" {
  export default function subsetFont(
    font: Buffer,
    text: string,
    options?: { targetFormat?: string; preserveName?: boolean },
  ): Promise<Buffer>;
}

declare module "stylus" {
  const stylus: {
    render(source: string, callback: (error: Error | null, css: string) => void): void;
  };
  export default stylus;
}

declare namespace App {
  interface Locals {
    requestId: string;
    requestContext: import("./host/request-context").RequestContext;
    locale: import("./crosscutting/i18n/index").Locale;
    services: import("./host/application").Services;
  }
}

interface OddmiscStatsResult {
  pageviews: number;
  visitors: number;
  visits: number;
  _fromCache?: boolean;
}

interface OddmiscBrowserClient {
  getSiteStats: () => Promise<OddmiscStatsResult>;
  getPageStats: (path: string) => Promise<OddmiscStatsResult>;
  clearCache: () => void;
}

interface Window {
  swup?: import("swup").default;
  oddmisc?: OddmiscBrowserClient;
  __himiUmamiStatsPromises?: Record<string, Promise<OddmiscStatsResult>>;
  __himiNavigationBound?: boolean;
  __himiSidebarBound?: boolean;
  __himiBannerBound?: boolean;
  __himiUmamiRuntimeBound?: boolean;
  pagefind?: {
    search: (query: string) => Promise<{
      results: Array<{ data: () => Promise<SearchResult> }>;
    }>;
  };
}

interface SearchResult {
  url: string;
  meta: { title: string };
  excerpt: string;
  content?: string;
  word_count?: number;
  filters?: Record<string, unknown>;
  anchors?: Array<{
    element: string;
    id: string;
    text: string;
    location: number;
  }>;
  weighted_locations?: Array<{
    weight: number;
    balanced_score: number;
    location: number;
  }>;
  locations?: number[];
  raw_content?: string;
  raw_url?: string;
  sub_results?: SearchResult[];
}
