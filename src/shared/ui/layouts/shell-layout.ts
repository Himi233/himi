import { PAGE_WIDTH, PAGE_WIDTH_DUAL } from "@/crosscutting/site/constants";
import { type SidebarPresentation, sidebarPresentation } from "@/crosscutting/site/shell-config";

export interface ShellSidebarConfig {
  arrangement: "single" | "dual";
  side: "left" | "right";
  hasPrimary: boolean;
  hasSecondary: boolean;
}

/**
 * 新壳层的侧栏响应式配置。规则与旧 `responsive-utils` 一致：
 * 1024px 以下单列；1024px 起侧栏 + 内容两列；dual 且副栏有 widget 时
 * 1280px 起升为三列并加宽页框。
 */
export function getShellSidebarConfig(config: SidebarPresentation = sidebarPresentation): ShellSidebarConfig {
  const widgets = config.enable ? config.components.filter((widget) => widget.enable) : [];
  return {
    arrangement: config.arrangement,
    side: config.side,
    hasPrimary: widgets.length > 0,
    hasSecondary: widgets.some((widget) => (widget.column ?? "primary") === "secondary"),
  };
}

export function isDualColumn(config: ShellSidebarConfig): boolean {
  return config.arrangement === "dual" && config.hasSecondary;
}

export function generateGridClasses(config: ShellSidebarConfig): string {
  if (!config.hasPrimary) return "grid-cols-1";
  if (isDualColumn(config)) {
    return config.side === "left"
      ? "grid-cols-1 lg:grid-cols-[var(--sidebar-width)_1fr] xl:grid-cols-[var(--sidebar-width)_1fr_var(--sidebar-width)]"
      : "grid-cols-1 lg:grid-cols-[1fr_var(--sidebar-width)] xl:grid-cols-[var(--sidebar-width)_1fr_var(--sidebar-width)]";
  }
  return config.side === "left"
    ? "grid-cols-1 lg:grid-cols-[var(--sidebar-width)_1fr]"
    : "grid-cols-1 lg:grid-cols-[1fr_var(--sidebar-width)]";
}

export function generatePrimarySidebarClasses(config: ShellSidebarConfig): string {
  const base = [
    "mb-4",
    "row-start-2",
    "row-end-3",
    "col-span-2",
    "lg:row-start-1",
    "lg:row-end-2",
    "lg:col-span-1",
    "lg:max-w-[var(--sidebar-width)]",
    "onload-animation",
  ];
  if (config.side === "left") {
    base.push("lg:col-start-1");
  } else if (isDualColumn(config)) {
    base.push("lg:col-start-2", "xl:col-start-3");
  } else {
    base.push("lg:col-start-2");
  }
  return base.join(" ");
}

export function generateSecondarySidebarClasses(config: ShellSidebarConfig): string {
  const base = [
    "hidden",
    "xl:block",
    "xl:row-start-1",
    "xl:row-end-2",
    "xl:col-span-1",
    "xl:max-w-[var(--sidebar-width)]",
    "onload-animation",
  ];
  base.push(config.side === "left" ? "xl:col-start-3" : "xl:col-start-1");
  return base.join(" ");
}

export function generateMainContentClasses(config: ShellSidebarConfig): string {
  const base = ["transition-swup-fade", "col-span-2", "lg:col-span-1", "overflow-hidden", "min-w-0"];
  if (isDualColumn(config)) {
    base.push("lg:col-start-2", "xl:col-start-2");
  } else if (config.side === "left") {
    base.push("lg:col-start-2");
  } else {
    base.push("lg:col-start-1");
  }
  return base.join(" ");
}

export function resolveShellPageWidth(config: ShellSidebarConfig = getShellSidebarConfig()): string {
  return isDualColumn(config) ? `${PAGE_WIDTH_DUAL}rem` : `${PAGE_WIDTH}rem`;
}
