/**
 * 侧栏音乐本地运行时（新分层版）。
 *
 * 来源：`src/shared/utils/music/music-runtime.ts` + `playlist.ts`，按新内容层裁剪：
 * - 仅支持 local 曲目（`musicConfig` 新契约只允许 provider "local"，无 Meting/混合歌单）；
 * - 保留旧运行时的核心行为：懒创建 Audio、按需加载音源、播放/暂停、上一首/下一首、
 *   顺序/单曲循环/随机、拖动进度、音量（localStorage `himi:music:volume`）、静音、
 *   自动跳过不可用音源（source-unavailable 兜底）、自动播放受限提示、销毁清理；
 * - 不发起任何网络请求（封面与音频 URL 已在服务端经 resolveContentAssetUrl 解析）。
 */

export type PlaybackMode = "sequence" | "repeat-one" | "shuffle";
export type MusicStatus = "idle" | "loading" | "ready" | "playing" | "paused" | "error";
export type MusicErrorCode = "empty-playlist" | "source-unavailable" | "autoplay-blocked" | "invalid-track";

export const PLAYBACK_MODES: readonly PlaybackMode[] = ["sequence", "repeat-one", "shuffle"];
export const MUSIC_VOLUME_STORAGE_KEY = "himi:music:volume";

export interface MusicTrack {
  readonly id: string;
  readonly title: string;
  readonly artist?: string;
  readonly cover?: string;
  readonly source: string;
  readonly duration?: number;
}

export interface ResolvedMusicOptions {
  readonly provider: "local";
  readonly playlist: readonly MusicTrack[];
  readonly coverEffect: "rotating-cookie" | "swaying-square";
  readonly defaultVolume: number;
  readonly defaultMode: PlaybackMode;
}

export interface MusicSnapshot {
  readonly playlist: readonly MusicTrack[];
  readonly currentIndex: number;
  readonly currentTrack: MusicTrack | null;
  readonly status: MusicStatus;
  readonly currentTime: number;
  readonly duration: number;
  readonly volume: number;
  readonly muted: boolean;
  readonly mode: PlaybackMode;
  readonly error: MusicErrorCode | null;
}

export interface MusicRuntime {
  initialize(): Promise<void>;
  getSnapshot(): MusicSnapshot;
  subscribe(listener: (snapshot: MusicSnapshot) => void): () => void;
  play(): Promise<void>;
  pause(): void;
  toggle(): Promise<void>;
  select(index: number): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
  seek(seconds: number): void;
  setVolume(value: number): void;
  setMuted(value: boolean): void;
  setMode(mode: PlaybackMode): void;
  destroy(): void;
}

export function clampMusicVolume(value: number, fallback = 0.7): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

export function nextTrackIndex(
  currentIndex: number,
  length: number,
  mode: PlaybackMode,
  random: () => number = Math.random,
): number {
  if (length <= 0) return -1;
  if (length === 1 || mode === "repeat-one") return Math.max(0, currentIndex);
  if (mode !== "shuffle") return (Math.max(0, currentIndex) + 1) % length;
  const offset = 1 + Math.floor(random() * (length - 1));
  return (Math.max(0, currentIndex) + offset) % length;
}

export function previousTrackIndex(
  currentIndex: number,
  length: number,
  mode: PlaybackMode,
  random: () => number = Math.random,
): number {
  if (length <= 0) return -1;
  if (length === 1 || mode === "repeat-one") return Math.max(0, currentIndex);
  if (mode === "shuffle") return nextTrackIndex(currentIndex, length, mode, random);
  return (Math.max(0, currentIndex) - 1 + length) % length;
}

interface RuntimeState {
  currentIndex: number;
  status: MusicStatus;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  mode: PlaybackMode;
  error: MusicErrorCode | null;
}

interface MediaListeners {
  loadedmetadata: () => void;
  durationchange: () => void;
  timeupdate: () => void;
  play: () => void;
  pause: () => void;
  ended: () => void;
  error: () => void;
}

export interface MusicRuntimeDependencies {
  createAudio?: () => HTMLAudioElement;
  getStorage?: () => Storage | null;
  random?: () => number;
}

function finiteMediaValue(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function isAutoplayError(error: unknown): boolean {
  return error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError");
}

export function createMusicRuntime(
  options: ResolvedMusicOptions,
  dependencies: MusicRuntimeDependencies = {},
): MusicRuntime {
  let currentPlaylist: readonly MusicTrack[] = Object.freeze(
    options.playlist.map((track) => Object.freeze({ ...track })),
  );
  const listeners = new Set<(snapshot: MusicSnapshot) => void>();
  const createAudio = dependencies.createAudio ?? (() => new Audio());
  const getStorage = dependencies.getStorage ?? (() => (typeof window === "undefined" ? null : window.localStorage));
  const random = dependencies.random ?? Math.random;

  const hasInitialTracks = currentPlaylist.length > 0;
  let state: RuntimeState = {
    currentIndex: hasInitialTracks ? 0 : -1,
    status: "idle",
    currentTime: 0,
    duration: currentPlaylist[0]?.duration ?? 0,
    volume: clampMusicVolume(options.defaultVolume),
    muted: false,
    mode: options.defaultMode,
    error: hasInitialTracks ? null : "empty-playlist",
  };
  let audio: HTMLAudioElement | null = null;
  let mediaListeners: MediaListeners | null = null;
  let sourceGeneration = 0;
  let playbackAttemptGeneration = 0;
  let playbackRequested = false;
  let loadedIndex = -1;
  const failedTrackIds = new Set<string>();
  const knownDurations = new Map<string, number>();

  function snapshot(): MusicSnapshot {
    return Object.freeze({
      playlist: currentPlaylist,
      currentIndex: state.currentIndex,
      currentTrack: currentPlaylist[state.currentIndex] ?? null,
      status: state.status,
      currentTime: state.currentTime,
      duration: state.duration,
      volume: state.volume,
      muted: state.muted,
      mode: state.mode,
      error: state.error,
    });
  }

  function emit(): void {
    const next = snapshot();
    for (const listener of listeners) listener(next);
  }

  function patch(next: Partial<RuntimeState>): void {
    state = { ...state, ...next };
    emit();
  }

  function readStoredVolume(): number {
    try {
      const raw = getStorage()?.getItem(MUSIC_VOLUME_STORAGE_KEY);
      if (raw == null || raw.trim() === "") return state.volume;
      const stored = Number(raw);
      return Number.isFinite(stored) && stored >= 0 && stored <= 1 ? stored : state.volume;
    } catch {
      return state.volume;
    }
  }

  function persistVolume(volume: number): void {
    try {
      getStorage()?.setItem(MUSIC_VOLUME_STORAGE_KEY, String(volume));
    } catch {
      // Storage is an optional enhancement; playback remains functional without it.
    }
  }

  function removeMediaListeners(): void {
    if (!audio || !mediaListeners) return;
    for (const [event, listener] of Object.entries(mediaListeners)) {
      audio.removeEventListener(event, listener);
    }
    mediaListeners = null;
  }

  function bindMediaListeners(generation: number): void {
    if (!audio) return;
    const isCurrent = () => generation === sourceGeneration && audio !== null;
    mediaListeners = {
      loadedmetadata: () => {
        if (!isCurrent() || !audio) return;
        const duration = finiteMediaValue(audio.duration);
        const track = currentPlaylist[state.currentIndex];
        if (track && duration > 0) knownDurations.set(track.id, duration);
        patch({
          status: audio.paused ? "ready" : "playing",
          duration: duration || track?.duration || knownDurations.get(track?.id ?? "") || 0,
          error: null,
        });
      },
      durationchange: () => {
        if (!isCurrent() || !audio) return;
        const duration = finiteMediaValue(audio.duration);
        const track = currentPlaylist[state.currentIndex];
        if (track && duration > 0) knownDurations.set(track.id, duration);
        patch({
          duration: duration || track?.duration || knownDurations.get(track?.id ?? "") || 0,
        });
      },
      timeupdate: () => {
        if (!isCurrent() || !audio) return;
        patch({ currentTime: Math.max(0, audio.currentTime) });
      },
      play: () => {
        if (!isCurrent() || !audio) return;
        if (!playbackRequested) {
          audio.pause();
          return;
        }
        patch({ status: "playing", error: null });
      },
      pause: () => {
        if (!isCurrent() || state.status === "error") return;
        patch({ status: state.currentTime > 0 ? "paused" : "ready" });
      },
      ended: () => {
        if (!isCurrent()) return;
        playbackRequested = false;
        void advanceAfterEnded();
      },
      error: () => {
        if (!isCurrent()) return;
        void recoverFromSourceError();
      },
    };
    for (const [event, listener] of Object.entries(mediaListeners)) {
      audio.addEventListener(event, listener);
    }
  }

  function initialize(): Promise<void> {
    if (audio) return Promise.resolve();
    audio = createAudio();
    audio.preload = "none";
    const volume = readStoredVolume();
    audio.volume = volume;
    audio.muted = state.muted;
    patch({ volume });
    return Promise.resolve();
  }

  async function ensureSource(): Promise<number | null> {
    await initialize();
    if (state.currentIndex < 0 || !currentPlaylist[state.currentIndex]) {
      patch({ status: "error", error: "empty-playlist" });
      return null;
    }
    if (!audio) return null;
    if (loadedIndex === state.currentIndex && audio.getAttribute("src")) {
      return sourceGeneration;
    }

    sourceGeneration += 1;
    const generation = sourceGeneration;
    removeMediaListeners();
    audio.pause();
    audio.removeAttribute("src");
    const track = currentPlaylist[state.currentIndex];
    if (!track) {
      patch({ status: "error", error: "empty-playlist" });
      return null;
    }
    loadedIndex = state.currentIndex;
    audio.src = track.source;
    bindMediaListeners(generation);
    audio.load();
    patch({
      status: "loading",
      currentTime: 0,
      duration: (track.duration && track.duration > 0 ? track.duration : knownDurations.get(track.id)) ?? 0,
      error: null,
    });
    return generation;
  }

  async function playLoadedSource(resetRecovery = true): Promise<void> {
    if (resetRecovery) failedTrackIds.clear();
    playbackRequested = true;
    const attempt = ++playbackAttemptGeneration;
    const generation = await ensureSource();
    if (attempt !== playbackAttemptGeneration || generation === null || !audio) return;
    try {
      await audio.play();
      if (attempt !== playbackAttemptGeneration || generation !== sourceGeneration) return;
      patch({ status: "playing", error: null });
    } catch (error) {
      if (attempt !== playbackAttemptGeneration || generation !== sourceGeneration) return;
      playbackRequested = false;
      if (isAutoplayError(error)) {
        patch({ status: "error", error: "autoplay-blocked" });
        return;
      }
      await recoverFromSourceError();
    }
  }

  async function selectInternal(index: number, autoplay: boolean): Promise<void> {
    playbackRequested = false;
    playbackAttemptGeneration += 1;
    if (!Number.isInteger(index) || index < 0 || index >= currentPlaylist.length) {
      patch({ status: "error", error: "invalid-track" });
      return;
    }
    const track = currentPlaylist[index];
    const isSameLoadedSource = loadedIndex === index && Boolean(audio?.getAttribute("src"));
    if (audio) audio.pause();
    if (isSameLoadedSource && audio) {
      audio.currentTime = 0;
    } else {
      loadedIndex = -1;
    }
    const fallbackDuration =
      (track ? knownDurations.get(track.id) : undefined) ??
      (isSameLoadedSource ? (audio ? finiteMediaValue(audio.duration) : 0) || state.duration : 0);
    patch({
      currentIndex: index,
      status: "idle",
      currentTime: 0,
      duration: track?.duration && track.duration > 0 ? track.duration : fallbackDuration,
      error: null,
    });
    if (autoplay) await playLoadedSource(false);
    else await ensureSource();
  }

  async function recoverFromSourceError(): Promise<void> {
    const currentTrack = currentPlaylist[state.currentIndex];
    if (!currentTrack) {
      patch({ status: "error", error: "empty-playlist" });
      return;
    }
    failedTrackIds.add(currentTrack.id);
    if (failedTrackIds.size >= currentPlaylist.length) {
      patch({ status: "error", error: "source-unavailable" });
      return;
    }
    for (let offset = 1; offset < currentPlaylist.length; offset += 1) {
      const candidate = (state.currentIndex + offset) % currentPlaylist.length;
      const track = currentPlaylist[candidate];
      if (track && !failedTrackIds.has(track.id)) {
        await selectInternal(candidate, true);
        return;
      }
    }
    patch({ status: "error", error: "source-unavailable" });
  }

  async function advanceAfterEnded(): Promise<void> {
    failedTrackIds.clear();
    const index = nextTrackIndex(state.currentIndex, currentPlaylist.length, state.mode, random);
    await selectInternal(index, true);
  }

  function pauseInternal(): void {
    playbackRequested = false;
    playbackAttemptGeneration += 1;
    if (!audio) return;
    audio.pause();
    patch({ status: state.currentTime > 0 ? "paused" : "ready" });
  }

  return {
    initialize,
    getSnapshot: snapshot,
    subscribe(listener) {
      listeners.add(listener);
      listener(snapshot());
      let subscribed = true;
      return () => {
        if (!subscribed) return;
        subscribed = false;
        listeners.delete(listener);
      };
    },
    async play() {
      await playLoadedSource(true);
    },
    pause() {
      pauseInternal();
    },
    async toggle() {
      if (state.status === "playing") pauseInternal();
      else await playLoadedSource(true);
    },
    async select(index) {
      failedTrackIds.clear();
      await selectInternal(index, true);
    },
    async next() {
      failedTrackIds.clear();
      const mode = state.mode === "repeat-one" ? "sequence" : state.mode;
      const index = nextTrackIndex(state.currentIndex, currentPlaylist.length, mode, random);
      await selectInternal(index, true);
    },
    async previous() {
      failedTrackIds.clear();
      if (audio && audio.currentTime > 3) {
        audio.currentTime = 0;
        patch({ currentTime: 0 });
        return;
      }
      const mode = state.mode === "repeat-one" ? "sequence" : state.mode;
      const index = previousTrackIndex(state.currentIndex, currentPlaylist.length, mode, random);
      await selectInternal(index, true);
    },
    seek(seconds) {
      if (!Number.isFinite(seconds) || seconds < 0) return;
      const requestedIndex = state.currentIndex;
      void ensureSource().then((generation) => {
        if (generation === null || generation !== sourceGeneration || requestedIndex !== state.currentIndex || !audio) {
          return;
        }
        const duration = finiteMediaValue(audio.duration) || state.duration;
        const target = duration > 0 ? Math.min(seconds, duration) : seconds;
        audio.currentTime = target;
        patch({ currentTime: target });
      });
    },
    setVolume(value) {
      const volume = clampMusicVolume(value, state.volume);
      if (audio) audio.volume = volume;
      patch({ volume });
      persistVolume(volume);
    },
    setMuted(value) {
      if (audio) audio.muted = value;
      patch({ muted: value });
    },
    setMode(mode) {
      if (!PLAYBACK_MODES.includes(mode)) return;
      patch({ mode });
    },
    destroy() {
      sourceGeneration += 1;
      playbackAttemptGeneration += 1;
      playbackRequested = false;
      removeMediaListeners();
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
      }
      audio = null;
      loadedIndex = -1;
      failedTrackIds.clear();
      knownDurations.clear();
      currentPlaylist = Object.freeze(options.playlist.map((track) => Object.freeze({ ...track })));
      const hasTracks = currentPlaylist.length > 0;
      state = {
        currentIndex: hasTracks ? 0 : -1,
        status: "idle",
        currentTime: 0,
        duration: currentPlaylist[0]?.duration ?? 0,
        volume: state.volume,
        muted: false,
        mode: options.defaultMode,
        error: hasTracks ? null : "empty-playlist",
      };
      emit();
    },
  };
}

interface SharedRuntime {
  runtime: MusicRuntime;
  users: number;
}

let shared: SharedRuntime | null = null;

/**
 * 取共享运行时（Swup 页面切换不重挂时保持播放状态）；每次调用登记一个使用者，
 * 由 `releaseMusicRuntime` 在组件销毁时配对释放，使用者清零才真正销毁 Audio 与监听。
 */
export function getMusicRuntime(options: ResolvedMusicOptions): MusicRuntime {
  if (!shared) shared = { runtime: createMusicRuntime(options), users: 0 };
  shared.users += 1;
  return shared.runtime;
}

export function releaseMusicRuntime(runtime: MusicRuntime): void {
  if (!shared || shared.runtime !== runtime) return;
  shared.users -= 1;
  if (shared.users <= 0) {
    shared.runtime.destroy();
    shared = null;
  }
}

export function destroyMusicRuntime(): void {
  shared?.runtime.destroy();
  shared = null;
}
