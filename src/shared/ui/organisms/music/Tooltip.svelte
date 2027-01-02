<script lang="ts">
/**
 * 轻量提示气泡（本地实现，替代上游 Shirone atoms/overlay/Tooltip.svelte）。
 * 旧实现把气泡挂到 document.body 并做视口碰撞；这里保留 hover/focus 显示、
 * 放在锚点上方（placement="top" 为音乐控制栏场景），纯 CSS 定位，不拦截指针事件。
 * 无障碍主通道仍是 IconButton 的 aria-label；气泡文本仅供视觉提示。
 */
let {
  label = "",
  placement = "bottom",
  children,
}: {
  label?: string;
  placement?: "top" | "bottom";
  class?: string;
  children?: import("svelte").Snippet;
} = $props();
</script>

<span class="m3-tooltip" data-placement={placement} data-tip={label}>
	{@render children?.()}
</span>

<style lang="stylus">
.m3-tooltip
	position: relative
	display: inline-flex

	&::after
		content: attr(data-tip)
		position: absolute
		left: 50%
		bottom: calc(100% + 0.375rem)
		transform: translate(-50%, 0.25rem) scale(0.96)
		max-width: 18rem
		padding: 0.375rem 0.75rem
		border-radius: var(--shape-corner-xs)
		background: var(--inverse-surface, #303030)
		color: var(--inverse-on-surface, #f2f2f2)
		font: var(--m3e-type-body-small)
		text-align: left
		white-space: nowrap
		overflow-wrap: anywhere
		z-index: 30
		opacity: 0
		pointer-events: none
		box-shadow: var(--m3e-elevation-1)
		transition:
			opacity var(--m3e-duration-short, 150ms) var(--m3e-easing-standard, cubic-bezier(0.2, 0, 0, 1)),
			transform var(--m3e-duration-short, 150ms) var(--m3e-easing-standard, cubic-bezier(0.2, 0, 0, 1))

	&:hover::after,
	&:focus-within::after
		opacity: 1
		transform: translate(-50%, 0) scale(1)

	&[data-placement="bottom"]::after
		top: calc(100% + 0.375rem)
		bottom: auto

	@media (prefers-reduced-motion: reduce)
		&::after
			transition: none
</style>
