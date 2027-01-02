/**
 * 侧栏本地动效动作：替代上游 Shirone `@utils/motion` 的 reveal / collapse 最小实现，
 * 仅用于 CalendarView（切月网格淡入、当日文章列表展开/收起）。
 * 尊重 prefers-reduced-motion；不可用 Web Animations 时直接落终态。
 */
const EASING = "cubic-bezier(0.05, 0.7, 0.1, 1)";

function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function reveal(node: HTMLElement, options: { duration?: number; fromX?: number } = {}) {
  if (typeof node.animate !== "function" || reducedMotion()) return {};
  const duration = options.duration ?? 220;
  const fromX = options.fromX ?? 0;
  const animation = node.animate(
    [
      { opacity: 0, transform: `translateX(${fromX}rem)` },
      { opacity: 1, transform: "translateX(0)" },
    ],
    { duration, easing: EASING },
  );
  return {
    destroy() {
      animation.cancel();
    },
  };
}

export function collapse(node: HTMLElement, params: { open: boolean }) {
  let current = params.open;
  let first = true;

  function apply(open: boolean, animate: boolean) {
    if (!animate || typeof node.animate !== "function" || reducedMotion()) {
      node.style.height = open ? "" : "0px";
      node.style.opacity = open ? "1" : "0";
      node.style.overflow = open ? "" : "hidden";
      return;
    }
    if (open) {
      const target = node.scrollHeight;
      node.style.height = "0px";
      node.style.opacity = "0";
      node.style.overflow = "hidden";
      const animation = node.animate(
        [
          { height: "0px", opacity: 0 },
          { height: `${target}px`, opacity: 1 },
        ],
        { duration: 220, easing: EASING },
      );
      animation.onfinish = () => {
        node.style.height = "";
        node.style.opacity = "1";
        node.style.overflow = "";
      };
      animation.oncancel = () => {};
    } else {
      const target = node.offsetHeight;
      node.style.overflow = "hidden";
      const animation = node.animate(
        [
          { height: `${target}px`, opacity: 1 },
          { height: "0px", opacity: 0 },
        ],
        { duration: 200, easing: EASING },
      );
      animation.onfinish = () => {
        node.style.height = "0px";
        node.style.opacity = "0";
      };
    }
  }

  if (first) {
    first = false;
    apply(current, false);
  }

  return {
    update(next: { open: boolean }) {
      if (next.open !== current) {
        current = next.open;
        apply(current, true);
      }
    },
  };
}
