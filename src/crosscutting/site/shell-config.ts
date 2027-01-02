/**
 * 共享壳层的表现配置。
 *
 * 这些领域目前不来自内容仓 YAML（内容仓只覆盖 site/profile/projects/skills/music），
 * 因此把默认值集中在这里供当前代码与共享壳层消费；不得为取默认值回引已移除的配置目录。
 */
export type ShellPageKey = "home" | "archive" | "projects" | "about" | "post";

export type SidebarWidgetType =
  "profile" | "music" | "announcement" | "categories" | "tags" | "series" | "stats" | "calendar" | "toc";

export interface SidebarWidget {
  readonly type: SidebarWidgetType;
  readonly enable: boolean;
  readonly slot: "top" | "sticky";
  readonly column?: "primary" | "secondary";
  readonly pages?: readonly ShellPageKey[];
  readonly collapseAfter?: number;
}

export interface SidebarPresentation {
  readonly enable: boolean;
  readonly arrangement: "single" | "dual";
  readonly side: "left" | "right";
  readonly components: readonly SidebarWidget[];
}

export const sidebarPresentation: SidebarPresentation = {
  enable: true,
  arrangement: "dual",
  side: "left",
  components: [
    { type: "profile", enable: true, slot: "top" },
    { type: "music", enable: true, slot: "top" },
    { type: "announcement", enable: true, slot: "top", pages: ["home"] },
    {
      type: "categories",
      enable: true,
      slot: "sticky",
      collapseAfter: 5,
      pages: ["home", "archive", "projects", "about"],
    },
    {
      type: "series",
      enable: true,
      slot: "sticky",
      collapseAfter: 5,
      pages: ["home", "archive", "projects", "about"],
    },
    {
      type: "tags",
      enable: true,
      slot: "sticky",
      collapseAfter: 6,
      pages: ["home", "archive", "projects", "about"],
    },
    {
      type: "stats",
      enable: true,
      slot: "top",
      column: "secondary",
      pages: ["home", "archive"],
    },
    { type: "calendar", enable: true, slot: "top", column: "secondary" },
    {
      type: "toc",
      enable: true,
      slot: "sticky",
      column: "secondary",
      pages: ["post"],
    },
  ],
};

export interface AnnouncementPresentation {
  readonly title: string;
  readonly content: string;
  readonly closable: boolean;
  readonly link: {
    readonly enable: boolean;
    readonly text: string;
    readonly url: string;
    readonly external: boolean;
  };
}

export const announcementPresentation: AnnouncementPresentation = {
  title: "",
  content: "The only way to do great work is to love what you do",
  closable: true,
  link: {
    enable: true,
    text: "GitHub",
    url: "https://github.com",
    external: true,
  },
};

export type FabItemType = "reading" | "top" | "toc" | "comment" | "home";

export interface FabItem {
  readonly type: FabItemType;
  readonly enable?: boolean;
  readonly devices?: readonly ("mobile" | "tablet" | "desktop")[];
  readonly pages?: readonly ShellPageKey[];
  readonly depth?: number;
  readonly closeOnSelect?: boolean;
  readonly onlySubPages?: boolean;
}

export const fabPresentation: {
  readonly enable: boolean;
  readonly align: "start" | "end";
  readonly size: "small" | "regular" | "large";
  readonly items: readonly FabItem[];
} = {
  enable: true,
  align: "end",
  size: "regular",
  items: [
    { type: "reading", enable: true },
    { type: "top", enable: true, devices: ["mobile", "tablet", "desktop"] },
    {
      type: "toc",
      enable: true,
      devices: ["mobile", "tablet"],
      pages: ["post"],
      depth: 3,
      closeOnSelect: true,
    },
    { type: "comment", enable: true, devices: ["mobile", "tablet"], pages: ["post"] },
    { type: "home", enable: true, devices: ["mobile", "tablet"], onlySubPages: true },
  ],
};

export const contextMenuPresentation = {
  enable: true,
  actions: ["copySelection", "backToTop", "sharePageLink"] as const,
};

export type ContextMenuAction = (typeof contextMenuPresentation.actions)[number];

export const readingControlsPresentation = {
  enable: true,
};
