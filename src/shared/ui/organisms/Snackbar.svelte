<script lang="ts">
/**
 * 共享壳层 Snackbar（全局提示条）。
 *
 * 由 `overlay/events.ts` 的事件总线驱动，任何脚本都可以通过
 * `showSnackbar(message, options)` 触发。事件名沿用 Shirone 上游的 `m3e:snackbar`，
 * Markdown 复制按钮通过现有事件触发本组件。
 *
 * Layout 挂载：`<Snackbar client:load />`（或 client:idle；旧 Layout 为 client:only）。
 * 文案由派发方传入翻译后的 message / action.label，本组件不做 i18n。
 */
import { onMount } from "svelte";
// biome-ignore lint/correctness/noUnusedImports: Svelte components are referenced in the template.
import Icon from "../atoms/Icon.svelte";
import { SNACKBAR_EVENT, type SnackbarDetail } from "./overlay/events";

const AUTO_DISMISS_MS = 3500;

let message = $state("");
let icon = $state("");
let actionLabel = $state("");
let actionOnClick: (() => void) | null = null;
let visible = $state(false);
let timer: ReturnType<typeof setTimeout> | null = null;

function clearTimer(): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}

function show(detail: SnackbarDetail | undefined): void {
  if (!detail?.message) return;
  message = detail.message;
  icon = detail.icon ?? "";
  actionLabel = detail.action?.label ?? "";
  actionOnClick = detail.action?.onClick ?? null;
  visible = true;
  clearTimer();
  timer = setTimeout(() => {
    timer = null;
    visible = false;
  }, AUTO_DISMISS_MS);
}

function handleAction(): void {
  actionOnClick?.();
  visible = false;
  clearTimer();
}

onMount(() => {
  const listener = (event: Event) => {
    show((event as CustomEvent<SnackbarDetail>).detail);
  };
  window.addEventListener(SNACKBAR_EVENT, listener);
  return () => {
    window.removeEventListener(SNACKBAR_EVENT, listener);
    clearTimer();
  };
});
</script>

<div class={visible ? "m3-snackbar visible" : "m3-snackbar"} role="status" aria-live="polite">
  {#if icon}
    <span class="m3-snackbar__icon" aria-hidden="true"><Icon icon={icon}></Icon></span>
  {/if}
  <span class="m3-snackbar__message">{message}</span>
  {#if actionLabel}
    <button type="button" class="m3-snackbar__action" onclick={handleAction}>{actionLabel}</button>
  {/if}
</div>

<style>
  .m3-snackbar {
    position: fixed;
    left: 50%;
    bottom: 1.5rem;
    /* M3 SnackbarHost：fade + scale 0.8↔1，无 slide */
    transform: translate(-50%, 0) scale(0.8);
    display: flex;
    align-items: center;
    min-height: 3rem;
    padding: 0.875rem 1rem;
    gap: 0.5rem;
    max-width: min(calc(100vw - 2rem), 40rem);
    box-sizing: border-box;
    border-radius: var(--shape-corner-xs, var(--radius-card, 0.75rem));
    background: var(--surface-container-high, var(--color-surface));
    color: var(--on-surface, var(--color-ink));
    font: var(--m3e-type-body-medium, 400 0.875rem/1.25rem var(--font-sans, system-ui, sans-serif));
    box-shadow: var(
      --m3e-elevation-3,
      0 4px 16px color-mix(in oklab, var(--color-ink, currentColor) 18%, transparent)
    );
    border: 1px solid var(--outline-variant, var(--color-line));
    opacity: 0;
    pointer-events: none;
    transition:
      opacity var(--m3e-duration-short, 150ms) var(--m3e-easing-standard, cubic-bezier(0.2, 0, 0, 1)),
      transform var(--m3e-duration-medium, 250ms)
        var(--m3e-easing-emphasized-decelerate, cubic-bezier(0.05, 0.7, 0.1, 1));
    z-index: 100;
  }

  .m3-snackbar.visible {
    opacity: 1;
    transform: translate(-50%, 0) scale(1);
    pointer-events: auto;
  }

  .m3-snackbar__message {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .m3-snackbar__icon {
    display: flex;
    flex-shrink: 0;
  }

  .m3-snackbar__icon :global(svg) {
    width: 1.5rem;
    height: 1.5rem;
  }

  .m3-snackbar__action {
    margin-left: auto;
    padding: 0.25rem 0.5rem;
    margin-right: -0.25rem;
    border: none;
    background: none;
    color: var(--primary, var(--color-primary));
    font: var(--m3e-type-label-large, 500 0.875rem/1.25rem var(--font-sans, system-ui, sans-serif));
    cursor: pointer;
    border-radius: var(--shape-corner-xs, var(--radius-card, 0.75rem));
    white-space: nowrap;
  }

  .m3-snackbar__action:hover {
    background: color-mix(in srgb, var(--primary, var(--color-primary)) 8%, transparent);
  }

  .m3-snackbar__action:focus-visible {
    outline: 2px solid var(--primary, var(--color-primary));
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    .m3-snackbar {
      transition: none;
      transform: translate(-50%, 0);
    }
  }
</style>
