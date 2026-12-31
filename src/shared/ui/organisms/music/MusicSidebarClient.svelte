<script lang="ts">
import Icon from "@iconify/svelte";
import { onMount } from "svelte";
import IconButton from "../sidebar/atoms/IconButton.svelte";
import { collapse } from "../sidebar/motion";
import ProgressIndicator from "./ProgressIndicator.svelte";
import type { MusicErrorCode, MusicRuntime, MusicSnapshot, PlaybackMode, ResolvedMusicOptions } from "./runtime";
import { clampMusicVolume, getMusicRuntime, releaseMusicRuntime } from "./runtime";
import Tooltip from "./Tooltip.svelte";

interface Labels {
  previous: string;
  play: string;
  pause: string;
  next: string;
  mute: string;
  unmute: string;
  playbackMode: string;
  modeSequence: string;
  modeRepeatOne: string;
  modeShuffle: string;
  progress: string;
  volume: string;
  showPlaylist: string;
  hidePlaylist: string;
  empty: string;
  loading: string;
  notRequested: string;
  nowPlaying: string;
  errors: Record<MusicErrorCode, string>;
}

interface Props {
  options: ResolvedMusicOptions;
  labels: Labels;
}

let { options, labels }: Props = $props();
let runtime = $state<MusicRuntime | null>(null);
const hasInitialTracks = options.playlist.length > 0;
let snapshot = $state<MusicSnapshot>({
  playlist: options.playlist,
  currentIndex: hasInitialTracks ? 0 : -1,
  currentTrack: options.playlist[0] ?? null,
  status: "idle",
  currentTime: 0,
  duration: options.playlist[0]?.duration ?? 0,
  volume: clampMusicVolume(options.defaultVolume),
  muted: false,
  mode: options.defaultMode,
  error: hasInitialTracks ? null : "empty-playlist",
});
let playlistOpen = $state(false);
let playerEl = $state<HTMLElement | null>(null);
const clipId = $props.id();
const playlistId = "sidebar-music-playlist";

const modeLabels: Record<PlaybackMode, string> = {
  sequence: labels.modeSequence,
  "repeat-one": labels.modeRepeatOne,
  shuffle: labels.modeShuffle,
};
const modeIcons: Record<PlaybackMode, string> = {
  sequence: "material-symbols:repeat-rounded",
  "repeat-one": "material-symbols:repeat-one-rounded",
  shuffle: "material-symbols:shuffle-rounded",
};

const playing = $derived(snapshot.status === "playing");
const loading = $derived(snapshot.status === "loading");
const hasTracks = $derived(snapshot.playlist.length > 0);
const currentTitle = $derived(snapshot.currentTrack?.title ?? (loading ? labels.loading : labels.empty));
const currentArtist = $derived(snapshot.currentTrack?.artist ?? (loading ? "..." : "—"));

const modeLabel = $derived(modeLabels[snapshot.mode]);
const modeIcon = $derived(modeIcons[snapshot.mode]);
const duration = $derived(Math.max(0, snapshot.duration));
let draggingSeek = $state(false);
let dragTime = $state<number | null>(null);

const currentEffectiveTime = $derived(draggingSeek && dragTime !== null ? dragTime : snapshot.currentTime);
const progressMax = $derived(duration > 0 ? duration : 1);
const progressRatio = $derived(duration > 0 ? Math.min(Math.max(currentEffectiveTime / duration, 0), 1) : 0);
const displayTime = $derived(formatTime(currentEffectiveTime));
const displayDuration = $derived(formatTime(duration));
const progressLabel = $derived(
  labels.progress.replace("{current}", displayTime).replace("{duration}", displayDuration),
);
const volumeLabel = $derived(labels.volume.replace("{volume}", String(Math.round(snapshot.volume * 100))));
const liveMessage = $derived.by(() => {
  if (snapshot.error && snapshot.status === "error") return labels.errors[snapshot.error];
  if (snapshot.status === "loading") return labels.loading;
  if (snapshot.currentTrack && snapshot.status === "playing") {
    return labels.nowPlaying.replace("{title}", snapshot.currentTrack.title);
  }
  return "";
});

onMount(() => {
  const shared = getMusicRuntime(options);
  runtime = shared;
  const unsubscribe = shared.subscribe((next) => {
    snapshot = next;
  });
  // 本地歌单无需网络预取：Audio 仅在首次播放/拖动进度时创建与加载。
  return () => {
    unsubscribe();
    releaseMusicRuntime(shared);
    runtime = null;
  };
});

function formatTime(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "0:00";
  const seconds = Math.floor(value);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function cycleMode(): void {
  const modes: PlaybackMode[] = ["sequence", "repeat-one", "shuffle"];
  const index = modes.indexOf(snapshot.mode);
  runtime?.setMode(modes[(index + 1) % modes.length]);
}

function togglePlaylist(): void {
  playlistOpen = !playlistOpen;
  if (playlistOpen) void runtime?.initialize();
}

function onProgressPointerDown(): void {
  draggingSeek = true;
}

function onProgressInput(event: Event): void {
  const val = Number((event.currentTarget as HTMLInputElement).value);
  dragTime = Number.isFinite(val) ? Math.max(0, val) : null;
}

function onProgressChange(event: Event): void {
  const val = Number((event.currentTarget as HTMLInputElement).value);
  cancelSeek();
  if (Number.isFinite(val)) {
    runtime?.seek(Math.max(0, val));
  }
}

function cancelSeek(): void {
  draggingSeek = false;
  dragTime = null;
}

function setVolume(event: Event): void {
  runtime?.setVolume(Number((event.currentTarget as HTMLInputElement).value));
}
</script>

	<div class="music-player" data-music-player bind:this={playerEl}>
		<div class="music-player__track">
			<svg width="0" height="0" class="music-player__clip" class:music-player__clip--playing={playing} aria-hidden="true">
				<clipPath id={clipId} clipPathUnits="objectBoundingBox">
					{#if options.coverEffect === "swaying-square"}
						<rect x="0" y="0" width="1" height="1" rx=".5" />
					{:else}
						<path d="M1 .5A.5 .5 0 1 1 0 .5A.5 .5 0 1 1 1 .5Z" />
					{/if}
				</clipPath>
			</svg>
			<div class="music-player__cover" style:clip-path={`url(#${clipId})`}>
				{#if snapshot.currentTrack?.cover}
					<img
						src={snapshot.currentTrack.cover}
						alt=""
						loading="lazy"
						decoding="async"
					/>
				{:else}
					<Icon icon="material-symbols:music-note-rounded" aria-hidden="true" />
				{/if}
			</div>
			<div class="music-player__metadata">
				<strong title={currentTitle}>{currentTitle}</strong>
				<span title={currentArtist}>{currentArtist}</span>
			</div>
			<div class="music-player__submeta">
				<div class="music-player__time-display" aria-hidden="true">
					<span>{displayTime}</span>
					<span class="music-player__time-separator">/</span>
					<span>{displayDuration}</span>
				</div>
				<div class="music-player__volume-inline">
					<Tooltip label={snapshot.muted ? labels.unmute : labels.mute} placement="top">
						<IconButton
							icon="material-symbols:volume-up-rounded"
							checkedIcon="material-symbols:volume-off-rounded"
							label={snapshot.muted ? labels.unmute : labels.mute}
							size="xsmall"
							toggle
							checked={snapshot.muted}
							onclick={() => runtime?.setMuted(!snapshot.muted)}
						/>
					</Tooltip>
					<div class="music-player__volume-slider-wrap">
						<input
							type="range"
							min="0"
							max="1"
							step="0.01"
							value={snapshot.volume}
							aria-label={volumeLabel}
							oninput={setVolume}
							class="music-player__volume-slider"
							style={`--vol-pct: ${Math.round(snapshot.volume * 100)}%`}
						/>
					</div>
				</div>
			</div>
		</div>

		<div class="music-player__progress">
			<div class="music-player__progress-control">
				<ProgressIndicator
					progress={progressRatio}
					amplitude={playing ? 1 : 0}
					label={progressLabel}
					ariaHidden
					showThumb
					class="music-player__progress-visual"
				/>
				<input
					type="range"
					min="0"
					max={progressMax}
					step="0.1"
					value={Math.min(currentEffectiveTime, progressMax)}
					disabled={duration <= 0 || !hasTracks}
					aria-label={progressLabel}
					onpointerdown={onProgressPointerDown}
					onpointerup={onProgressChange}
					onpointercancel={cancelSeek}
					oninput={onProgressInput}
					onchange={onProgressChange}
				/>
			</div>
		</div>

		<div class="music-player__controls">
			<Tooltip label={modeLabel} placement="top">
				<IconButton
					icon={modeIcon}
					label={`${labels.playbackMode}: ${modeLabel}`}
					size="xsmall"
					disabled={!hasTracks}
					onclick={cycleMode}
				/>
			</Tooltip>
			<Tooltip label={labels.previous} placement="top">
				<IconButton
					icon="material-symbols:skip-previous-rounded"
					label={labels.previous}
					size="small"
					disabled={!hasTracks}
					onclick={() => void runtime?.previous()}
				/>
			</Tooltip>
			<Tooltip label={playing ? labels.pause : labels.play} placement="top">
				<IconButton
					icon="material-symbols:play-arrow-rounded"
					checkedIcon="material-symbols:pause-rounded"
					label={playing ? labels.pause : labels.play}
					variant="filled"
					size="medium"
					toggle
					checked={playing}
					disabled={!hasTracks}
					onclick={() => void runtime?.toggle()}
				/>
			</Tooltip>
			<Tooltip label={labels.next} placement="top">
				<IconButton
					icon="material-symbols:skip-next-rounded"
					label={labels.next}
					size="small"
					disabled={!hasTracks}
					onclick={() => void runtime?.next()}
				/>
			</Tooltip>
			<Tooltip label={playlistOpen ? labels.hidePlaylist : labels.showPlaylist} placement="top">
				<IconButton
					icon="material-symbols:queue-music-rounded"
					label={playlistOpen ? labels.hidePlaylist : labels.showPlaylist}
					size="xsmall"
					class="music-player__playlist-toggle"
					ariaExpanded={playlistOpen}
					ariaControls={playlistId}
					disabled={!hasTracks}
					onclick={togglePlaylist}
				/>
			</Tooltip>
		</div>

		<div
			id={playlistId}
			class="music-player__playlist-panel"
			inert={!playlistOpen}
			aria-hidden={!playlistOpen}
			use:collapse={{ open: playlistOpen }}
		>
		{#if hasTracks}
			<ol class="music-player__playlist">
				{#each snapshot.playlist as track, index (track.id)}
					<li>
						<button
							type="button"
							class={`music-player__playlist-item m3-state-layer${index === snapshot.currentIndex ? " music-player__playlist-item--current" : ""}`}
							aria-current={index === snapshot.currentIndex ? "true" : undefined}
							onclick={() => void runtime?.select(index)}
						>
							<span class="music-player__playlist-index" aria-hidden="true">
								{#if index === snapshot.currentIndex && playing}
									<Icon icon="material-symbols:play-arrow-rounded" />
								{:else}
									{index + 1}
								{/if}
							</span>
							<span class="music-player__playlist-copy">
								<strong>{track.title}</strong>
								{#if track.artist}<span>{track.artist}</span>{/if}
							</span>
							{#if track.duration}
								<time>{formatTime(track.duration)}</time>
							{/if}
						</button>
					</li>
				{/each}
			</ol>
		{:else}
			<p class="music-player__empty">{labels.empty}</p>
		{/if}
	</div>

	{#if snapshot.error && snapshot.status === "error"}
		<p class="music-player__error">{labels.errors[snapshot.error]}</p>
	{/if}
	<p class="sr-only" aria-live="polite" aria-atomic="true">{liveMessage}</p>
</div>

<style lang="stylus">
.music-player
	min-width: 0
	display: flex
	flex-direction: column
	gap: var(--m3e-space-1)
	color: var(--on-surface)

	&__track
		display: grid
		grid-template-columns: 3.25rem minmax(0, 1fr)
		align-items: center
		gap: var(--m3e-space-1) var(--m3e-space-3)
		min-width: 0

	&__cover
		position: relative
		width: 3.25rem
		height: 3.25rem
		display: grid
		place-items: center
		overflow: hidden
		background: var(--secondary-container)
		color: var(--on-secondary-container)

		> svg
			width: 1.5rem
			height: 1.5rem

		img
			width: 100%
			height: 100%
			object-fit: cover

	&__clip
		position: absolute

		path, rect
			transform-origin: 0.5px 0.5px

		path
			animation: music-cookie-spin 30s linear infinite paused

		rect
			animation: music-square-sway 8s cubic-bezier(0.37, 0, 0.63, 1) -2s infinite paused

		&--playing path,
		&--playing rect
			animation-play-state: running

	&__metadata
		min-width: 0
		display: flex
		flex-direction: column
		gap: var(--m3e-space-1)

		strong,
		span
			overflow: hidden
			text-overflow: ellipsis
			white-space: nowrap

		strong
			font: var(--m3e-type-title-medium)

		span
			font: var(--m3e-type-body-small)
			color: var(--on-surface-variant)

	&__submeta
		grid-column: 1 / -1
		display: flex
		justify-content: space-between
		align-items: center

	&__time-display
		display: inline-flex
		align-items: center
		gap: var(--m3e-space-1)
		font: var(--m3e-type-label-small)
		font-variant-numeric: tabular-nums
		color: var(--on-surface-variant)

	&__time-separator
		opacity: 0.5

	&__volume-inline
		display: flex
		align-items: center
		gap: var(--m3e-space-1)

		.m3-icon-button
			color: var(--on-surface-variant)

			&:hover
				color: var(--primary)

	&__volume-slider-wrap
		position: relative
		width: 5rem
		height: 2rem
		display: flex
		align-items: center

	&__volume-slider
		appearance: none
		-webkit-appearance: none
		width: 100%
		height: 100%
		box-sizing: border-box
		margin: 0
		padding: 0
		border: none
		border-radius: var(--shape-corner-full)
		background: linear-gradient(to right, var(--primary) 0%, var(--primary) var(--vol-pct, 70%), var(--surface-container-highest) var(--vol-pct, 70%), var(--surface-container-highest) 100%) center / 100% 0.25rem no-repeat
		cursor: pointer
		outline: none

		&::-webkit-slider-runnable-track
			appearance: none
			-webkit-appearance: none
			height: 0.25rem
			border-radius: var(--shape-corner-full)
			background: transparent
			border: none

		&::-webkit-slider-thumb
			appearance: none
			-webkit-appearance: none
			width: 0.75rem
			height: 0.75rem
			margin-top: -0.25rem
			border: none
			border-radius: var(--shape-corner-full)
			background: var(--primary)
			box-shadow: 0 0 0 1px var(--surface-container-lowest)
			transition: transform var(--m3e-duration-short) var(--m3e-easing-standard)

			&:hover
				transform: scale(1.3)

		&::-moz-range-track
			height: 0.25rem
			border-radius: var(--shape-corner-full)
			background: transparent
			border: none

		&::-moz-range-progress
			height: 0.25rem
			border-radius: var(--shape-corner-full)
			background: var(--primary)

		&::-moz-range-thumb
			width: 0.75rem
			height: 0.75rem
			border: none
			border-radius: var(--shape-corner-full)
			background: var(--primary)
			box-shadow: 0 0 0 1px var(--surface-container-lowest)
			transition: transform var(--m3e-duration-short) var(--m3e-easing-standard)

			&:hover
				transform: scale(1.3)

		&:focus-visible
			outline: 2px solid var(--primary)
			outline-offset: 2px

		&:disabled
			cursor: default
			opacity: 0.38

	&__playlist-item time
		font: var(--m3e-type-label-small)
		font-variant-numeric: tabular-nums
		color: var(--on-surface-variant)

	&__progress
		display: flex
		flex-direction: column
		gap: var(--m3e-space-1)

	&__progress-control
		position: relative
		width: 100%
		height: 2rem
		display: flex
		align-items: center
		touch-action: pan-y

		.m3-progress
			position: relative
			z-index: 0
			width: 100%
			max-width: none
			pointer-events: none

		input
			appearance: none
			-webkit-appearance: none
			position: absolute
			inset: 0
			z-index: 2
			width: 100%
			height: 100%
			margin: 0
			padding: 0
			border: none
			background: transparent !important
			opacity: 0
			cursor: pointer
			accent-color: transparent

			&::-webkit-slider-runnable-track
				appearance: none
				-webkit-appearance: none
				background: transparent !important
				border: none
				height: 100%

			&::-webkit-slider-thumb
				appearance: none
				-webkit-appearance: none
				opacity: 0
				width: 1.25rem
				height: 1.25rem
				background: transparent !important
				border: none
				box-shadow: none

			&::-moz-range-track
				background: transparent !important
				border: none
				height: 100%

			&::-moz-range-thumb
				opacity: 0
				width: 1.25rem
				height: 1.25rem
				background: transparent !important
				border: none
				box-shadow: none

			&:disabled
				cursor: default

		&:has(input:focus-visible)
			outline: 2px solid var(--primary)
			outline-offset: 2px
			border-radius: var(--shape-corner-s)

	&__controls
		display: flex
		justify-content: space-between
		align-items: center
		padding: 0 0.25rem

		.m3-icon-button
			color: var(--on-surface-variant)

			&:hover:not(:disabled)
				color: var(--primary)

			&--filled
				color: var(--on-primary)

				&:hover:not(:disabled)
					color: var(--on-primary)

	&__playlist-panel
		overflow: hidden

	&__playlist
		list-style: none
		max-height: 12rem
		display: flex
		flex-direction: column
		gap: var(--m3e-space-1)
		margin: 0
		padding: 0.25rem 0 0
		overflow-y: auto
		overscroll-behavior: contain
		scrollbar-width: none
		&::-webkit-scrollbar
			display: none

	&__playlist-item
		width: 100%
		min-height: 3rem
		display: grid
		grid-template-columns: 1.5rem minmax(0, 1fr) auto
		align-items: center
		gap: 0.5rem
		padding: 0.375rem 0.5rem
		border: none
		border-radius: var(--shape-corner-s)
		background: transparent
		color: var(--on-surface)
		text-align: left
		cursor: pointer
		--m3e-state-color: var(--on-surface)

		&--current
			background: var(--secondary-container)
			color: var(--on-secondary-container)
			--m3e-state-color: var(--on-secondary-container)

	&__playlist-index
		display: grid
		place-items: center
		font: var(--m3e-type-label-medium)
		font-variant-numeric: tabular-nums
		text-align: center

		> svg
			width: 1.125rem
			height: 1.125rem

	&__playlist-copy
		min-width: 0
		display: flex
		flex-direction: column

		strong,
		span
			overflow: hidden
			text-overflow: ellipsis
			white-space: nowrap

		strong
			font: var(--m3e-type-body-medium)

		span
			font: var(--m3e-type-body-small)
			opacity: 0.75

	&__empty,
	&__error
		margin: 0
		padding: 0.75rem
		border-radius: var(--shape-corner-s)
		font: var(--m3e-type-body-medium)

	&__empty
		background: var(--surface-container)
		color: var(--on-surface-variant)
		text-align: center

	&__error
		background: var(--error-container)
		color: var(--on-error-container)

@media (pointer: coarse)
	.music-player
		&__volume-slider-wrap,
		&__volume-inline .m3-icon-button
			height: 3rem

		&__volume-inline .m3-icon-button
			width: 3rem

		&__progress-control
			height: 3rem

		&__controls
			max-width: 22rem
			width: 100%
			margin: 0 auto
			.m3-icon-button
				min-width: 3rem
				min-height: 3rem

@keyframes music-square-sway
	0%, 100%
		transform: rotate(-10deg)
	50%
		transform: rotate(10deg)

@keyframes music-cookie-spin
	to
		transform: rotate(1turn)

html.motion-reduced .music-player__clip :is(path, rect)
	animation: none
	transition: none

@media (prefers-reduced-motion: reduce)
	.music-player__clip :is(path, rect)
		animation: none
		transition: none
</style>
