<script lang="ts">
/**
 * 轻量线性进度条（本地实现，替代上游 Shirone atoms/feedback/ProgressIndicator.svelte）。
 * 音乐播放器只用到「确定进度 + 跟随播放的视觉」这一子集：
 * - 保留 `.m3-progress m3-progress--linear m3-progress--wavy` 钩子与轨道/激活/滑块节点；
 * - 保留 `progress` / `amplitude`（播放时 1，暂停时 0）/ `label` / `showThumb` / `ariaHidden`；
 * - 简化：不渲染 Shirone 上游的 24 点 SVG 波浪路径与流动关键帧，改为轨道 + 激活条 + 轻微脉动高亮。
 */
let {
  progress = 0,
  amplitude = 0,
  label = "",
  ariaHidden = false,
  showThumb = true,
  class: className = "",
}: {
  progress?: number;
  amplitude?: number;
  label?: string;
  ariaHidden?: boolean;
  showThumb?: boolean;
  class?: string;
} = $props();

const ratio = $derived(Math.min(1, Math.max(0, progress)));
const pct = $derived(Math.round(ratio * 100));
</script>

<div
	class={`m3-progress m3-progress--linear m3-progress--wavy ${className}`}
	class:m3-progress--active={amplitude > 0}
	role="progressbar"
	aria-hidden={ariaHidden || undefined}
	aria-label={label}
	aria-valuenow={pct}
	aria-valuemin={0}
	aria-valuemax={100}
	style={`--pi-progress: ${pct}%`}
>
	<div class="m3-progress__track">
		<div class="m3-progress__active"></div>
		{#if showThumb}
			<span class="m3-progress__thumb" style={`left: ${pct}%`} aria-hidden="true"></span>
		{/if}
	</div>
</div>

<style lang="stylus">
.m3-progress
	width: 100%

.m3-progress__track
	position: relative
	width: 100%
	height: 0.25rem
	border-radius: var(--shape-corner-full, 9999px)
	background: var(--surface-container-highest, #e6e0e9)

.m3-progress__active
	position: absolute
	left: 0
	top: 0
	height: 100%
	width: var(--pi-progress, 0%)
	border-radius: var(--shape-corner-full, 9999px)
	background: var(--primary, #6750a4)
	transition: width 120ms linear

.m3-progress--active .m3-progress__active
	animation: music-progress-breathe 1.6s ease-in-out infinite

.m3-progress__thumb
	position: absolute
	top: 50%
	width: 0.75rem
	height: 0.75rem
	margin-left: -0.375rem
	border-radius: 50%
	background: var(--primary, #6750a4)
	transform: translateY(-50%)
	transition: left 120ms linear

@keyframes music-progress-breathe
	0%, 100%
		filter: brightness(1)
	50%
		filter: brightness(1.15)

@media (prefers-reduced-motion: reduce)
	.m3-progress__active,
	.m3-progress__thumb
		transition: none
		animation: none
</style>
