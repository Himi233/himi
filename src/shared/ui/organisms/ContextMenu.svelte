<script lang="ts">
/**
 * 共享壳层右键菜单 / 长按菜单。
 *
 * 动作与开关来自 `@/crosscutting/site/shell-config` 的 `contextMenuPresentation`：
 * copySelection（仅在有选中文本时可用）、backToTop（仅页面已滚动时可用）、
 * sharePageLink（复制页面链接）。文案按 `locale` 实时取自新 i18n 字典。
 *
 * 行为：
 * - 桌面：在正文区域右键触发；Shift+F10 / 菜单键（clientX/Y 为 0）按选区或目标定位。
 * - 触屏 / 笔：500ms 长按触发；长按后的首次外部点击只用于关闭菜单并拦截误触。
 * - 视口边缘夹紧（先估算、渲染后按实际尺寸二次夹紧）；Esc、外部指针按下、
 *   滚动、窗口尺寸变化、Swup / Astro 页面切换都会关闭。
 * - copy 成功/失败、复制链接均通过 `showSnackbar` 事件给出反馈。
 *
 * Layout 挂载：`<ContextMenu locale={locale} client:load />`（仅需在浏览器水合）。
 * 不再依赖旧 Menu / Icon / copyPageLink / snackbar utils。
 */

import { tick } from "svelte";
import { type Locale, type TranslationKey, translate } from "@/crosscutting/i18n";
import { resolveSitePageKey } from "@/crosscutting/site/route-key";
import { type ContextMenuAction, contextMenuPresentation, type ShellPageKey } from "@/crosscutting/site/shell-config";
// biome-ignore lint/correctness/noUnusedImports: Svelte components are referenced in the template.
import Icon from "../atoms/Icon.svelte";
import { copyPageLink, copyText } from "./overlay/clipboard";
import { showSnackbar } from "./overlay/events";

interface Props {
  locale: Locale;
  /** 可用动作；缺省使用共享壳层表现配置。 */
  actions?: readonly ContextMenuAction[];
  /** 限定生效页面（ShellPageKey，如 home/archive/projects/about/post）；缺省所有页面。 */
  pages?: readonly ShellPageKey[];
  /** 总开关；false 时不渲染、不注册任何监听。 */
  enable?: boolean;
}

let {
  locale,
  actions = contextMenuPresentation.actions,
  pages,
  enable = contextMenuPresentation.enable,
}: Props = $props();

const ACTION_LABELS: Record<ContextMenuAction, TranslationKey> = {
  copySelection: "copySelection",
  backToTop: "backToTop",
  sharePageLink: "copyLink",
};

const ACTION_ICONS: Record<ContextMenuAction, string> = {
  copySelection: "material-symbols:content-copy-rounded",
  backToTop: "material-symbols:keyboard-arrow-up-rounded",
  sharePageLink: "material-symbols:link-rounded",
};

const LONG_PRESS_MS = 500;
const LONG_PRESS_MOVE_TOLERANCE = 10;
const TOUCH_CONTEXT_GUARD_MS = 800;
const CLICK_SUPPRESS_MS = 1000;
const EXCLUDED_SELECTOR =
  "input, textarea, select, [contenteditable='true'], [contenteditable=''], [role='menu'], [data-native-context-menu]";

let open = $state(false);
let x = $state(0);
let y = $state(0);
let menuRoot = $state<HTMLDivElement>();
let selectionText = $state("");
let openedFromKeyboard = $state(false);
let visibleActions = $state<ContextMenuAction[]>([]);

let longPressTimer: ReturnType<typeof setTimeout> | null = null;
let longPressPointerId: number | null = null;
let longPressStartX = 0;
let longPressStartY = 0;
let longPressTarget: Element | null = null;
let lastTouchOpenAt = 0;
let suppressClickUntil = 0;

function prefersReducedMotion(): boolean {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.classList.contains("motion-reduced")
  );
}

/** 当前页面是否在允许列表内：优先 Swup 容器标记，其次 body，再按新路由键推断。 */
function isAllowedPage(): boolean {
  if (!pages?.length) return true;
  const page =
    document.querySelector("#swup-container")?.getAttribute("data-current-page") ??
    document.body.dataset.currentPage ??
    resolveSitePageKey(window.location.pathname);
  return Boolean(page) && pages.includes(page as ShellPageKey);
}

/** 触发区域：有 Swup 容器时限定其中；新布局没有 Swup 容器时限定 main。 */
function isContentTarget(target: Element): boolean {
  const swupContainer = document.querySelector("#swup-container");
  if (swupContainer) return swupContainer.contains(target);
  const main = document.querySelector("main, #main-content");
  return main ? main.contains(target) : true;
}

function isExcludedTarget(target: Element): boolean {
  return Boolean(target.closest(EXCLUDED_SELECTOR));
}

function isUsableTarget(target: Element): boolean {
  return (
    !target.closest(".context-menu-layer") && isAllowedPage() && isContentTarget(target) && !isExcludedTarget(target)
  );
}

function selectedTextAt(target: Element): string {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return "";
  try {
    if (!selection.getRangeAt(0).intersectsNode(target)) return "";
  } catch {
    return "";
  }
  return selection.toString().trim();
}

function keyboardAnchor(target: Element): { left: number; bottom: number } | null {
  const selection = window.getSelection();
  if (selection && !selection.isCollapsed && selection.rangeCount > 0) {
    const rangeRect = selection.getRangeAt(0).getBoundingClientRect();
    if (rangeRect.width !== 0 || rangeRect.height !== 0) {
      return { left: rangeRect.left, bottom: rangeRect.bottom };
    }
  }
  const targetRect = target.getBoundingClientRect();
  if (targetRect.width !== 0 || targetRect.height !== 0) {
    return { left: targetRect.left, bottom: targetRect.bottom };
  }
  return null;
}

function filterActions(): ContextMenuAction[] {
  return actions.filter((action) => {
    if (action === "copySelection") return selectionText.length > 0;
    if (action === "backToTop") return window.scrollY > 0;
    return true;
  });
}

async function settleMenuPosition(): Promise<void> {
  await tick();
  if (!open || !menuRoot) return;
  const bounds = menuRoot.getBoundingClientRect();
  if (bounds.width > 0 || bounds.height > 0) {
    x = Math.max(8, Math.min(x, window.innerWidth - bounds.width - 8));
    y = Math.max(8, Math.min(y, window.innerHeight - bounds.height - 8));
  }
  menuRoot.querySelector<HTMLButtonElement>(".m3-menu-item")?.focus({ preventScroll: true });
}

function showAt(clientX: number, clientY: number, target: Element, fromKeyboard: boolean): boolean {
  selectionText = selectedTextAt(target);
  visibleActions = filterActions();
  if (visibleActions.length === 0) {
    open = false;
    return false;
  }
  openedFromKeyboard = fromKeyboard;

  let anchorX = clientX;
  let anchorY = clientY;
  if (fromKeyboard) {
    const anchor = keyboardAnchor(target);
    anchorX = anchor?.left ?? 8;
    anchorY = anchor?.bottom ?? 8;
  }

  const estimatedWidth = 240;
  const estimatedItemHeight = 44;
  const estimatedHeight = Math.min(visibleActions.length * estimatedItemHeight + 16, 320);
  x = Math.max(8, Math.min(anchorX, window.innerWidth - estimatedWidth - 8));
  y = Math.max(8, Math.min(anchorY, window.innerHeight - estimatedHeight - 8));
  open = true;
  void settleMenuPosition();
  return true;
}

function close(): void {
  open = false;
}

function clearLongPress(): void {
  if (longPressTimer !== null) {
    clearTimeout(longPressTimer);
    longPressTimer = null;
  }
  longPressPointerId = null;
  longPressTarget = null;
}

function onContextMenu(event: MouseEvent): void {
  if (!enable || !(event.target instanceof Element)) return;
  const target = event.target;

  // 在自己的菜单上再次右键：保留菜单，不让浏览器原生菜单盖上来。
  if (target.closest(".context-menu-layer")) {
    event.preventDefault();
    return;
  }
  if (!isAllowedPage() || !isContentTarget(target) || isExcludedTarget(target)) {
    close();
    return;
  }

  const isKeyboard = event.clientX === 0 && event.clientY === 0;
  const pointerType = event instanceof PointerEvent ? event.pointerType : "mouse";
  const isTouchLike = pointerType !== "mouse";
  if (isTouchLike && open && performance.now() - lastTouchOpenAt < TOUCH_CONTEXT_GUARD_MS) {
    // 长按计时器已打开菜单后，浏览器再补发 contextmenu：只拦截原生长按菜单。
    event.preventDefault();
    clearLongPress();
    return;
  }

  clearLongPress();
  const opened = showAt(event.clientX, event.clientY, target, isKeyboard);
  if (opened) {
    event.preventDefault();
    if (isTouchLike) lastTouchOpenAt = performance.now();
  }
}

function onPointerDown(event: PointerEvent): void {
  if (!enable || event.pointerType === "mouse" || !event.isPrimary) return;
  if (!(event.target instanceof Element)) return;
  const target = event.target;
  if (!isUsableTarget(target)) return;

  clearLongPress();
  longPressPointerId = event.pointerId;
  longPressStartX = event.clientX;
  longPressStartY = event.clientY;
  longPressTarget = target;
  longPressTimer = setTimeout(() => {
    longPressTimer = null;
    longPressPointerId = null;
    const pressedTarget = longPressTarget;
    longPressTarget = null;
    if (!enable || !pressedTarget?.isConnected) return;
    const opened = showAt(longPressStartX, longPressStartY, pressedTarget, false);
    if (opened) {
      const now = performance.now();
      lastTouchOpenAt = now;
      suppressClickUntil = now + CLICK_SUPPRESS_MS;
    }
  }, LONG_PRESS_MS);
}

function onPointerMove(event: PointerEvent): void {
  if (longPressPointerId === null || event.pointerId !== longPressPointerId) return;
  if (Math.hypot(event.clientX - longPressStartX, event.clientY - longPressStartY) > LONG_PRESS_MOVE_TOLERANCE) {
    clearLongPress();
  }
}

function onPointerEnd(event: PointerEvent): void {
  if (longPressPointerId === null || event.pointerId !== longPressPointerId) return;
  clearLongPress();
}

/** 长按打开后，抬指生成的第一次菜单外 click 只用于防止误触，不激活底层元素。 */
function onClickCapture(event: MouseEvent): void {
  if (suppressClickUntil === 0) return;
  if (performance.now() > suppressClickUntil) {
    suppressClickUntil = 0;
    return;
  }
  const target = event.target;
  if (target instanceof Node && menuRoot?.contains(target)) {
    suppressClickUntil = 0;
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  suppressClickUntil = 0;
}

async function run(action: ContextMenuAction): Promise<void> {
  const text = selectionText;
  close();
  if (action === "backToTop") {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    return;
  }
  if (action === "copySelection") {
    const ok = await copyText(text);
    if (ok) {
      showSnackbar(translate(locale, "copySuccess"), { icon: ACTION_ICONS.copySelection });
    } else {
      showSnackbar(translate(locale, "copyFailed"));
    }
    return;
  }
  await copyPageLink(locale);
}

function menuItems(): HTMLButtonElement[] {
  if (!menuRoot) return [];
  return Array.from(menuRoot.querySelectorAll<HTMLButtonElement>(".m3-menu > .m3-menu-item"));
}

function handleMenuNavigation(event: KeyboardEvent): void {
  const items = menuItems();
  if (items.length === 0) return;
  const active = document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
  let index = active ? items.indexOf(active) : -1;

  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    openedFromKeyboard = true;
    if (index < 0) {
      items[event.key === "ArrowDown" ? 0 : items.length - 1]?.focus();
      return;
    }
    const direction = event.key === "ArrowDown" ? 1 : -1;
    items[(index + direction + items.length) % items.length]?.focus();
  } else if (event.key === "Home" || event.key === "End") {
    event.preventDefault();
    openedFromKeyboard = true;
    index = event.key === "Home" ? 0 : items.length - 1;
    items[index]?.focus();
  }
}

// 打开期间的关闭机制：外部指针按下、Esc、滚动、窗口变化。
$effect(() => {
  if (!open) return;
  const onPointerDownOutside = (event: PointerEvent) => {
    if (event.target instanceof Node && menuRoot?.contains(event.target)) return;
    close();
  };
  const onKeydown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.target instanceof Node && menuRoot?.contains(event.target)) {
      handleMenuNavigation(event);
    }
  };
  const onViewportChange = () => close();

  document.addEventListener("pointerdown", onPointerDownOutside, true);
  document.addEventListener("keydown", onKeydown);
  window.addEventListener("resize", onViewportChange);
  window.addEventListener("scroll", onViewportChange, true);
  return () => {
    document.removeEventListener("pointerdown", onPointerDownOutside, true);
    document.removeEventListener("keydown", onKeydown);
    window.removeEventListener("resize", onViewportChange);
    window.removeEventListener("scroll", onViewportChange, true);
  };
});

// 全局触发与页面切换清理；enable=false 时零监听。
$effect(() => {
  if (!enable) {
    close();
    clearLongPress();
    suppressClickUntil = 0;
    return;
  }
  const closeOnNavigate = () => {
    close();
    clearLongPress();
  };

  document.addEventListener("contextmenu", onContextMenu);
  document.addEventListener("pointerdown", onPointerDown, { passive: true });
  document.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("pointerup", onPointerEnd, { passive: true });
  document.addEventListener("pointercancel", onPointerEnd, { passive: true });
  document.addEventListener("click", onClickCapture, true);
  document.addEventListener("swup:visit:start", closeOnNavigate);
  document.addEventListener("swup:content:replace", closeOnNavigate);
  document.addEventListener("astro:before-preparation", closeOnNavigate);
  document.addEventListener("astro:page-load", closeOnNavigate);
  return () => {
    document.removeEventListener("contextmenu", onContextMenu);
    document.removeEventListener("pointerdown", onPointerDown);
    document.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("pointerup", onPointerEnd);
    document.removeEventListener("pointercancel", onPointerEnd);
    document.removeEventListener("click", onClickCapture, true);
    document.removeEventListener("swup:visit:start", closeOnNavigate);
    document.removeEventListener("swup:content:replace", closeOnNavigate);
    document.removeEventListener("astro:before-preparation", closeOnNavigate);
    document.removeEventListener("astro:page-load", closeOnNavigate);
    clearLongPress();
    suppressClickUntil = 0;
  };
});
</script>

{#if enable && open}
  <div
    bind:this={menuRoot}
    class={openedFromKeyboard
      ? "context-menu-layer context-menu--keyboard-focus"
      : "context-menu-layer"}
    data-context-menu
    style={`--context-menu-x: ${x}px; --context-menu-y: ${y}px`}
  >
    <div
      class="m3-menu m3-menu--standard context-menu"
      role="menu"
      aria-label={translate(locale, "more")}
    >
      {#each visibleActions as action (action)}
        <button
          class="m3-menu-item m3-state-layer"
          type="button"
          role="menuitem"
          data-context-menu-action={action}
          onclick={() => run(action)}
        >
          <Icon icon={ACTION_ICONS[action]} class="m3-menu-item__icon" aria-hidden="true" />
          <span class="m3-menu-item__label">{translate(locale, ACTION_LABELS[action])}</span>
        </button>
      {/each}
    </div>
  </div>
{/if}

<style>
  .context-menu-layer {
    position: fixed;
    left: var(--context-menu-x);
    top: var(--context-menu-y);
    z-index: 120;
    pointer-events: none;
  }

  .m3-menu {
    pointer-events: auto;
    box-sizing: border-box;
    width: max-content;
    min-width: 12rem;
    max-width: 17rem;
    max-height: min(20rem, calc(100vh - 1rem));
    overflow-y: auto;
    padding: 0.5rem 0.25rem;
    border-radius: var(--shape-corner-l, var(--radius-card, 1rem));
    background: var(--surface-container-low, var(--color-surface));
    box-shadow: var(
      --m3e-elevation-2,
      0 2px 8px color-mix(in oklab, var(--color-ink, currentColor) 16%, transparent)
    );
    color: var(--on-surface, var(--color-ink));
    font: var(--m3e-type-body-medium, 400 0.875rem/1.25rem var(--font-sans, system-ui, sans-serif));
  }

  .m3-menu-item {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    box-sizing: border-box;
    min-height: 3rem;
    padding: 0 0.75rem;
    border: none;
    border-radius: var(--shape-corner-m, calc(var(--radius-card, 1rem) * 0.75));
    background: transparent;
    color: var(--on-surface, var(--color-ink));
    font: var(--m3e-type-label-large, 500 0.875rem/1.25rem var(--font-sans, system-ui, sans-serif));
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    cursor: pointer;
    --m3e-state-color: var(--on-surface, var(--color-ink));
    -webkit-tap-highlight-color: transparent;
  }

  /* 局部补回 .m3-state-layer（新壳层未加载旧 theme/main.css 时也有交互反馈）。 */
  .m3-menu-item.m3-state-layer {
    position: relative;
    isolation: isolate;
    transition: background-color var(--m3e-duration-short, 150ms)
      var(--m3e-easing-standard, cubic-bezier(0.2, 0, 0, 1));
  }

  .m3-menu-item.m3-state-layer::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: inherit;
    background: color-mix(
      in oklab,
      var(--m3e-state-color, var(--on-surface, var(--color-ink))) 8%,
      transparent
    );
    opacity: 0;
    transition: opacity var(--m3e-duration-short, 150ms)
      var(--m3e-easing-standard, cubic-bezier(0.2, 0, 0, 1));
    pointer-events: none;
  }

  .m3-menu-item.m3-state-layer:hover::before,
  .m3-menu-item.m3-state-layer:focus-within::before,
  .m3-menu-item.m3-state-layer:focus-visible::before {
    opacity: 1;
    background: color-mix(
      in oklab,
      var(--m3e-state-color, var(--on-surface, var(--color-ink))) 8%,
      transparent
    );
  }

  .m3-menu-item.m3-state-layer:focus-visible::before {
    background: color-mix(
      in oklab,
      var(--m3e-state-color, var(--on-surface, var(--color-ink))) 10%,
      transparent
    );
  }

  .m3-menu-item.m3-state-layer:active::before {
    opacity: 1;
    background: color-mix(
      in oklab,
      var(--m3e-state-color, var(--on-surface, var(--color-ink))) 12%,
      transparent
    );
  }

  /* 指针打开的菜单不显示键盘焦点环；键盘打开时显示。 */
  .m3-menu-item:focus-visible {
    outline: none;
    outline-offset: 0;
  }

  .context-menu--keyboard-focus .m3-menu-item:focus-visible {
    outline: 2px solid var(--m3e-focus-outline, var(--primary, var(--color-primary)));
    outline-offset: 2px;
  }

  .context-menu-layer :global(.m3-menu-item__icon) {
    flex: 0 0 1.5rem;
    width: 1.5rem;
    height: 1.5rem;
    color: var(--on-surface-variant, var(--color-muted));
    display: block;
  }

  .m3-menu-item__label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  @media (hover: hover) and (pointer: fine) {
    /* 桌面密度 -1：48dp 行高降为 44dp，与旧菜单一致。 */
    .m3-menu-item {
      min-height: 2.75rem;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .m3-menu-item.m3-state-layer,
    .m3-menu-item.m3-state-layer::before {
      transition: none;
    }
  }
</style>
