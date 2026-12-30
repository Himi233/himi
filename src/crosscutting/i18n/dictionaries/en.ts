import type { zhCN } from "./zh-CN";

type TranslationKey = keyof typeof zhCN;

export const en = {
  "site.title": "Himi",
  "site.subtitle": "Beyond the ice",
  "common.skipToContent": "Skip to main content",
  "home.badge": "Infrastructure phase · SSR skeleton",
  "home.description":
    "The new front-end foundation is in place: page requests are rendered on the server, the browser talks only to this site, and business modules arrive in later phases.",
  "home.notice": "Pages such as home, articles, projects and about will be implemented during business development.",
  "notFound.title": "Page not found",
  "notFound.description": "The address you visited does not exist, or the page is not available yet.",
  "notFound.backHome": "Back to home",
  "serverError.title": "Service temporarily unavailable",
  "serverError.description": "Please try again later.",
} satisfies Record<TranslationKey, string>;
