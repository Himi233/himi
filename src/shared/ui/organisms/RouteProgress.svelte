<script lang="ts">
/**
 * 共享壳层页面切换进度条（轻量 indeterminate 线性进度条）。
 *
 * 实现参照上游 Shirone RouteProgress + ProgressIndicator 的 linear indeterminate 部分，
 * 不引用旧 ProgressIndicator / wavy-progress / swup utils：
 * - Swup 过渡：swup:visit:start 显示；page:view / visit:end / abort / fail /
 *   fetch:error / fetch:timeout 隐藏（与旧实现一致的 6 个结束事件）。
 * - Astro ClientRouter（页面未来切换后）：astro:before-preparation 显示，
 *   astro:page-load 隐藏。
 * - 样式预设取 `siteConfig.progressIndicator.style`：dual 双线 / single 单线。
 * - 顶栏覆盖 Banner 时 `top` 贴住视口上沿（沿用旧 body[data-banner-*] 属性）。
 * - 首屏不显示；无路由事件时零动画开销（CSS 动画仅在子元素存在时运行）。
 */

import { onMount } from "svelte";
import { siteConfig } from "@/crosscutting/site/site-config";

let visible = $state(false);
const style = siteConfig.progressIndicator.style;

function show(): void {
  visible = true;
}

function hide(): void {
  visible = false;
}

onMount(() => {
  const startEvents = ["swup:visit:start", "astro:before-preparation"];
  const endEvents = [
    "swup:page:view",
    "swup:visit:end",
    "swup:visit:abort",
    "swup:visit:fail",
    "swup:fetch:error",
    "swup:fetch:timeout",
    "astro:page-load",
  ];
  for (const event of startEvents) document.addEventListener(event, show);
  for (const event of endEvents) document.addEventListener(event, hide);
  return () => {
    for (const event of startEvents) document.removeEventListener(event, show);
    for (const event of endEvents) document.removeEventListener(event, hide);
  };
});
</script>

<div
  class={`route-progress route-progress--${style}${visible ? " route-progress--visible" : ""}`}
  aria-hidden="true"
>
  <div
    class="m3-progress m3-progress--linear m3-progress--indeterminate"
    role="progressbar"
    aria-hidden="true"
  >
    <div class="m3-progress__track">
      <div class="m3-progress__line m3-progress__line--1"></div>
      {#if style === "dual"}
        <div class="m3-progress__line m3-progress__line--2"></div>
      {/if}
    </div>
  </div>
</div>

<style>
  @property --himi-progress-h1 {
    syntax: "<number>";
    inherits: true;
    initial-value: 0;
  }
  @property --himi-progress-t1 {
    syntax: "<number>";
    inherits: true;
    initial-value: 0;
  }
  @property --himi-progress-h2 {
    syntax: "<number>";
    inherits: true;
    initial-value: 0;
  }
  @property --himi-progress-t2 {
    syntax: "<number>";
    inherits: true;
    initial-value: 0;
  }

  .route-progress {
    position: fixed;
    top: 4rem;
    left: 0;
    right: 0;
    height: 3px;
    z-index: 65;
    opacity: 0;
    pointer-events: none;
    overflow: hidden;
    transition:
      top var(--m3e-duration-short, 150ms) var(--m3e-easing-standard, cubic-bezier(0.2, 0, 0, 1)),
      opacity var(--m3e-duration-short, 150ms)
        var(--m3e-easing-standard, cubic-bezier(0.2, 0, 0, 1));
  }

  .route-progress--visible {
    opacity: 1;
  }

  :global(body[data-banner-visible="true"][data-banner-scrolled="false"]) .route-progress {
    top: 0;
  }

  .m3-progress--linear {
    width: 100%;
    height: 4px;
    --himi-progress-color: var(--primary, var(--color-primary));
    --himi-progress-track: var(--surface-container-highest, var(--color-line));
  }

  .m3-progress__track {
    position: relative;
    width: 100%;
    height: 100%;
    border-radius: var(--shape-corner-full, 999px);
    background: var(--himi-progress-track);
    overflow: hidden;
  }

  .m3-progress__line {
    position: absolute;
    top: 0;
    height: 100%;
    border-radius: var(--shape-corner-full, 999px);
    background: var(--himi-progress-color);
  }

  .m3-progress__line--1 {
    left: calc(var(--himi-progress-t1) * 100% + 2px);
    width: calc((var(--himi-progress-h1) - var(--himi-progress-t1)) * 100% - 4px);
    animation:
      himi-progress-h1 1750ms linear infinite,
      himi-progress-t1 1750ms linear infinite;
  }

  .m3-progress__line--2 {
    left: calc(var(--himi-progress-t2) * 100% + 2px);
    width: calc((var(--himi-progress-h2) - var(--himi-progress-t2)) * 100% - 4px);
    animation:
      himi-progress-h2 1750ms linear infinite,
      himi-progress-t2 1750ms linear infinite;
  }

  /* 官方 FirstLine/SecondLine head/tail 时序（总循环 1750ms），
     single 复用 Line1。 */
  @keyframes himi-progress-h1 {
    0% {
      --himi-progress-h1: 0;
    }
    57.14% {
      --himi-progress-h1: 1;
    }
    100% {
      --himi-progress-h1: 1;
    }
  }

  @keyframes himi-progress-t1 {
    0%,
    14.29% {
      --himi-progress-t1: 0;
    }
    71.43% {
      --himi-progress-t1: 1;
    }
    100% {
      --himi-progress-t1: 1;
    }
  }

  @keyframes himi-progress-h2 {
    0%,
    37.14% {
      --himi-progress-h2: 0;
    }
    85.71% {
      --himi-progress-h2: 1;
    }
    100% {
      --himi-progress-h2: 1;
    }
  }

  @keyframes himi-progress-t2 {
    0%,
    51.43% {
      --himi-progress-t2: 0;
    }
    100% {
      --himi-progress-t2: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .route-progress {
      transition: none;
    }

    /* 减少动效：不播放扫描动画，显示一段静态进度。 */
    .m3-progress__line {
      animation: none;
    }

    .m3-progress__line--1 {
      left: 30%;
      width: 40%;
    }

    .m3-progress__line--2 {
      display: none;
    }
  }
</style>
