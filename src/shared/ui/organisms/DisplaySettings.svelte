<script lang="ts">
/**
 * 显示设置面板（S2 共享壳层版）。
 *
 * 端口自旧主题 DisplaySettings：
 * - 配色（色相 / 9 宫格风格 / Color Spec）、背景（壁纸模式 / 纹理预设·尺寸·浓度）、
 *   布局（文章列表 list/grid / 减少动效）三组设置；
 * - 偏好经新分层 theme-utils / setting-utils 读写（localStorage key 与旧版一致）；
 * - 面板开合自包含：#display-settings-switch（TopAppBar）切换 #display-setting 的
 *   `float-panel-closed`；本组件监听 class 变化同步 aria / 懒加载配色引擎，并自行处理
 *   ESC 与点击外部关闭，不依赖 AppLayout 额外脚本；
 * - 文章列表布局：新分层暂无 postListConfig，本地默认 "list"，沿用 localStorage
 *   `post-list-mode`、`layout-mode-change` 事件与 `.m3e-post-list--{list,grid}` 类名。
 */
import Icon from "@iconify/svelte";
import { onMount } from "svelte";
import { type Locale, type TranslationKey, translate } from "@/crosscutting/i18n";
import { TEXTURE_SCALE_MAX, TEXTURE_SCALE_MIN } from "@/crosscutting/site/constants";
import { getDefaultSpec, getDefaultStyle, resolveDisplaySettings, siteConfig } from "@/crosscutting/site/site-config";
import { readPreference, writePreference } from "@/crosscutting/theme/preferences-storage";
import {
  getDefaultHue,
  getDefaultTextureOpacity,
  getDefaultTexturePreset,
  getDefaultTextureScale,
  getHue,
  getMotionPreference,
  getStoredTextureOpacity,
  getStoredTexturePreset,
  getStoredTextureScale,
  getStoredWallpaperMode,
  setHue,
  setMotionPreference,
  setTextureOpacity,
  setTexturePreset,
  setTextureScale,
  setWallpaperMode,
} from "@/crosscutting/theme/setting-utils";
import {
  getSpec,
  getStyle,
  loadSchemeEngine,
  setSpec,
  setStyle,
  warnSchemeEngineUnavailable,
} from "@/crosscutting/theme/theme-utils";
import { packMasonry } from "@/shared/ui/scripts/masonry";

interface Props {
  locale: Locale;
  class?: string;
}

let { locale, class: className = "" }: Props = $props();
const t = (key: TranslationKey) => translate(locale, key);

/** 与 src/crosscutting/theme/mc-types.ts 保持同一组字面量（该文件不在本组件的允许导入表内）。 */
type McStyle =
  "tonalSpot" | "vibrant" | "content" | "expressive" | "rainbow" | "fruitSalad" | "monochrome" | "neutral" | "fidelity";
type McSpec = "2021" | "2025";
type TexturePreset = "none" | "starlight" | "cyber-dots" | "topography" | "geometric" | "sakura";
type WallpaperMode = "banner" | "none";
type PostListMode = "list" | "grid";
type TabId = "color" | "background" | "layout";

const MC_STYLES: readonly McStyle[] = [
  "tonalSpot",
  "vibrant",
  "content",
  "expressive",
  "rainbow",
  "fruitSalad",
  "monochrome",
  "neutral",
  "fidelity",
];
const MC_SPECS: readonly McSpec[] = ["2021", "2025"];

// 布局模式（端口自旧 layout-mode.ts 的偏好存取部分；新分层无 postListConfig，默认 list）
const LAYOUT_MODE_KEY = "post-list-mode";
const LAYOUT_MODE_CHANGE_EVENT = "layout-mode-change";
const MODE_CLASS: Record<PostListMode, string> = {
  list: "m3e-post-list--list",
  grid: "m3e-post-list--grid",
};
function defaultLayoutMode(): PostListMode {
  return "list";
}
function getStoredLayoutMode(): PostListMode {
  const value = readPreference(LAYOUT_MODE_KEY);
  return value === "list" || value === "grid" ? value : defaultLayoutMode();
}
function writeLayoutMode(mode: PostListMode): void {
  writePreference(LAYOUT_MODE_KEY, mode);
}
function prefersReducedMotion(): boolean {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.classList.contains("motion-reduced")
  );
}
function setLayoutClasses(container: HTMLElement, mode: PostListMode): void {
  container.classList.remove(MODE_CLASS.list, MODE_CLASS.grid);
  container.classList.add(MODE_CLASS[mode]);
  container.dataset.layoutMode = mode;
}
/** 列表/网格切换的 FLIP 重排（切换类后重新打包瀑布流，再播放位移动效）。 */
function flipToMode(container: HTMLElement, mode: PostListMode): void {
  const cards = Array.from(container.querySelectorAll<HTMLElement>(".m3-blog-postcard"));
  const before = cards.map((card) => card.getBoundingClientRect());
  setLayoutClasses(container, mode);
  packMasonry(container);
  if (prefersReducedMotion()) return;
  const EASING = "cubic-bezier(0.2, 0, 0, 1)";
  cards.forEach((card, index) => {
    const rect = before[index];
    if (!rect) return;
    const dx = rect.left - card.getBoundingClientRect().left;
    const dy = rect.top - card.getBoundingClientRect().top;
    if (!dx && !dy) return;
    card.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], {
      duration: 400,
      easing: EASING,
    });
  });
}

const displayConfig = resolveDisplaySettings();

const defaultHue = getDefaultHue();
const defaultStyle = getDefaultStyle() as McStyle;
const defaultSpec = getDefaultSpec() as McSpec;
const defaultWallpaperMode: WallpaperMode = siteConfig.wallpaperMode?.defaultMode ?? "none";
const defaultTexturePreset: TexturePreset = (() => {
  const cfg = siteConfig.texture;
  return typeof cfg === "object" && cfg?.defaultPreset ? (cfg.defaultPreset as TexturePreset) : "starlight";
})();
const defaultTextureOpacity = (() => {
  const cfg = siteConfig.texture;
  return typeof cfg === "object" && typeof cfg?.defaultOpacity === "number" ? cfg.defaultOpacity : 0.12;
})();
const defaultTextureScale = 1;
const defaultPostListMode = defaultLayoutMode();

let mounted = $state(false);
let hue = $state(defaultHue);
let style = $state<McStyle>(defaultStyle);
let spec = $state<McSpec>(defaultSpec);
let dark = $state(false);
let panelOpen = $state(false);
let activeTab = $state<TabId>("color");
let bodyEl = $state<HTMLDivElement>();
let motionReduced = $state(false);
// 九宫格色卡在面板首次打开前不计算（9 次配色解算只在用户真正查看时发生）
let panelOpened = $state(false);
// 配色引擎（约 80 KB）不进首屏：面板首次打开时才加载，到达前色卡留空
let schemeEngine = $state<Awaited<ReturnType<typeof loadSchemeEngine>> | null>(null);
let schemeEngineRequested = false;
function requestSchemeEngine(): void {
  if (schemeEngine || schemeEngineRequested) return;
  schemeEngineRequested = true;
  void loadSchemeEngine()
    .then(
      (engine) => {
        schemeEngine = engine;
      },
      (error: unknown) => warnSchemeEngineUnavailable(error),
    )
    .finally(() => {
      schemeEngineRequested = false;
    });
}

let postListMode = $state<PostListMode>(defaultPostListMode);
let lastAppliedMode = defaultPostListMode;
let wallpaperMode = $state<WallpaperMode>(defaultWallpaperMode);
let lastAppliedWallpaperMode = defaultWallpaperMode;
let texturePreset = $state<TexturePreset>(defaultTexturePreset);
let lastAppliedTexturePreset = defaultTexturePreset;
let textureOpacity = $state<number>(defaultTextureOpacity);
let textureScale = $state<number>(defaultTextureScale);
let textureOpacityPercent = $derived(Math.round(textureOpacity * 100));

const wallpaperOptions = $derived([
  { value: "none" as const, label: t("wallpaperModeNone") },
  { value: "banner" as const, label: t("wallpaperModeBanner") },
]);

const layoutOptions = $derived([
  { value: "list" as const, label: t("layoutList") },
  { value: "grid" as const, label: t("layoutGrid") },
]);

const textureOptions: ReadonlyArray<{ value: TexturePreset; labelKey: TranslationKey }> = [
  { value: "none", labelKey: "texturePresetNone" },
  { value: "starlight", labelKey: "texturePresetStarlight" },
  { value: "cyber-dots", labelKey: "texturePresetCyberDots" },
  { value: "topography", labelKey: "texturePresetTopography" },
  { value: "geometric", labelKey: "texturePresetGeometric" },
  { value: "sakura", labelKey: "texturePresetSakura" },
];

const panelTabs = $derived(
  [
    {
      value: "color" as const,
      label: t("displayTabColor"),
      icon: "material-symbols:palette-outline-rounded",
      enabled: true,
    },
    {
      value: "background" as const,
      label: t("displayTabBackground"),
      icon: "material-symbols:wallpaper-rounded",
      enabled: Boolean(displayConfig.wallpaperMode || displayConfig.texture),
    },
    {
      value: "layout" as const,
      label: t("displayTabLayout"),
      icon: "material-symbols:view-agenda-outline-rounded",
      enabled: Boolean(displayConfig.layoutMode || displayConfig.reduceMotion),
    },
  ].filter((tab) => tab.enabled),
);

function syncPanelOpen(open: boolean): void {
  panelOpen = open;
  const trigger = document.getElementById("display-settings-switch");
  trigger?.setAttribute("aria-controls", "display-setting");
  trigger?.setAttribute("aria-expanded", String(open));
}

function closePanel(): void {
  document.getElementById("display-setting")?.classList.add("float-panel-closed");
  document.getElementById("display-settings-switch")?.focus();
}

function handleGridKeydown(event: KeyboardEvent): void {
  const deltas: Record<string, number> = {
    ArrowRight: 1,
    ArrowLeft: -1,
    ArrowDown: 3,
    ArrowUp: -3,
  };
  const group = event.currentTarget as HTMLElement;
  const items = Array.from(group.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
  const index = items.indexOf(document.activeElement as HTMLButtonElement);
  if (index < 0) return;
  let next = -1;
  if (event.key in deltas) next = (index + (deltas[event.key] ?? 0) + items.length) % items.length;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = items.length - 1;
  if (next < 0) return;
  event.preventDefault();
  items[next]?.focus();
  items[next]?.click();
}

onMount(() => {
  // —— 读取访客偏好（仅客户端，SSR 不触碰 document / localStorage） ——
  hue = getHue();
  style = getStyle() as McStyle;
  spec = getSpec() as McSpec;
  motionReduced = getMotionPreference();
  postListMode = getStoredLayoutMode();
  lastAppliedMode = postListMode;
  wallpaperMode = getStoredWallpaperMode();
  lastAppliedWallpaperMode = wallpaperMode;
  texturePreset = getStoredTexturePreset();
  lastAppliedTexturePreset = texturePreset;
  textureOpacity = getStoredTextureOpacity();
  textureScale = getStoredTextureScale();
  dark = document.documentElement.classList.contains("dark");
  document.getElementById("display-settings-switch")?.setAttribute("aria-controls", "display-setting");
  mounted = true;

  const observer = new MutationObserver(() => {
    dark = document.documentElement.classList.contains("dark");
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });

  const panel = document.getElementById("display-setting");
  let panelWasOpen = false;
  const onPanelClassChange = () => {
    const open = !panel?.classList.contains("float-panel-closed");
    syncPanelOpen(Boolean(open));
    if (open && !panelWasOpen) {
      panelOpened = true;
      requestSchemeEngine();
    }
    panelWasOpen = Boolean(open);
  };
  const panelObserver = new MutationObserver(onPanelClassChange);
  if (panel) {
    panelObserver.observe(panel, {
      attributes: true,
      attributeFilter: ["class"],
    });
    onPanelClassChange();
  }

  // —— 自包含的点击外部 / ESC 关闭（旧 Layout 的 setClickOutsideToClose 由本组件接管） ——
  const onDocumentClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Node)) return;
    const targetPanel = document.getElementById("display-setting");
    if (!targetPanel || targetPanel.classList.contains("float-panel-closed")) return;
    if (targetPanel.contains(target)) return;
    const trigger = document.getElementById("display-settings-switch");
    if (trigger === target || trigger?.contains(target)) return;
    targetPanel.classList.add("float-panel-closed");
  };
  const onDocumentKeydown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const targetPanel = document.getElementById("display-setting");
    if (!targetPanel || targetPanel.classList.contains("float-panel-closed")) return;
    targetPanel.classList.add("float-panel-closed");
  };
  document.addEventListener("click", onDocumentClick);
  document.addEventListener("keydown", onDocumentKeydown);

  // 供 AppLayout 主动开合的集成钩子（可选）
  const controller = {
    open: () => document.getElementById("display-setting")?.classList.remove("float-panel-closed"),
    close: () => document.getElementById("display-setting")?.classList.add("float-panel-closed"),
    toggle: () => document.getElementById("display-setting")?.classList.toggle("float-panel-closed"),
  };
  (window as unknown as { __himiDisplaySettings?: typeof controller }).__himiDisplaySettings = controller;

  return () => {
    observer.disconnect();
    panelObserver.disconnect();
    document.removeEventListener("click", onDocumentClick);
    document.removeEventListener("keydown", onDocumentKeydown);
    if ((window as unknown as { __himiDisplaySettings?: unknown }).__himiDisplaySettings === controller) {
      delete (window as unknown as { __himiDisplaySettings?: unknown }).__himiDisplaySettings;
    }
  };
});

$effect(() => {
  if (!mounted) return;
  if (hue || hue === 0) setHue(hue);
});
$effect(() => {
  if (!mounted) return;
  setStyle(style);
});
$effect(() => {
  if (!mounted) return;
  setSpec(spec);
});
$effect(() => {
  if (!mounted) return;
  setMotionPreference(motionReduced);
});
$effect(() => {
  if (!mounted) return;
  if (wallpaperMode === lastAppliedWallpaperMode) return;
  lastAppliedWallpaperMode = wallpaperMode;
  setWallpaperMode(wallpaperMode);
});
$effect(() => {
  if (!mounted) return;
  if (texturePreset === lastAppliedTexturePreset) return;
  lastAppliedTexturePreset = texturePreset;
  setTexturePreset(texturePreset);
});
$effect(() => {
  if (!mounted) return;
  setTextureOpacity(textureOpacity);
});
$effect(() => {
  if (!mounted) return;
  setTextureScale(textureScale);
});
$effect(() => {
  if (!mounted) return;
  if (postListMode === lastAppliedMode) return;
  lastAppliedMode = postListMode;
  writeLayoutMode(postListMode);
  window.dispatchEvent(
    new CustomEvent(LAYOUT_MODE_CHANGE_EVENT, {
      detail: { layout: postListMode },
    }),
  );
  const container = document.getElementById("post-list");
  if (container) flipToMode(container, postListMode);
});

const defaultTextureOpacityForReset = getDefaultTextureOpacity();

/** 完整重置：色相 / 配色风格 / Color Spec / 列表布局 / 页面背景 / 背景纹理 / 动效偏好全部还原为站点默认 */
function confirmReset(): void {
  hue = defaultHue;
  style = defaultStyle;
  spec = defaultSpec;
  postListMode = defaultPostListMode;
  wallpaperMode = defaultWallpaperMode;
  texturePreset = defaultTexturePreset;
  textureOpacity = defaultTextureOpacityForReset;
  textureScale = defaultTextureScale;
  motionReduced = false;
}

/** 是否有可重置的偏离（控制 Reset 按钮禁用态） */
const isDirty = $derived(
  hue !== defaultHue ||
    style !== defaultStyle ||
    spec !== defaultSpec ||
    postListMode !== defaultPostListMode ||
    wallpaperMode !== defaultWallpaperMode ||
    texturePreset !== defaultTexturePreset ||
    textureOpacity !== defaultTextureOpacityForReset ||
    textureScale !== defaultTextureScale ||
    motionReduced,
);

function styleKey(s: McStyle): TranslationKey {
  switch (s) {
    case "tonalSpot":
      return "styleTonalSpot";
    case "vibrant":
      return "styleVibrant";
    case "content":
      return "styleContent";
    case "expressive":
      return "styleExpressive";
    case "rainbow":
      return "styleRainbow";
    case "fruitSalad":
      return "styleFruitSalad";
    case "monochrome":
      return "styleMonochrome";
    case "neutral":
      return "styleNeutral";
    case "fidelity":
      return "styleFidelity";
  }
}

/** 某个风格在当前色相/明暗/规范下的 primary/secondary/tertiary */
function styleColors(s: McStyle, h: number, d: boolean, sp: McSpec) {
  if (!schemeEngine) return null;
  const scheme = schemeEngine.resolveScheme(h, d, s, sp);
  return {
    primary: scheme.primary ?? "#888",
    secondary: scheme.secondary ?? "#888",
    tertiary: scheme.tertiary ?? "#888",
  };
}

/** 当前主色（标题右侧预览圆点） */
const currentColor = $derived((panelOpened ? styleColors(style, hue, dark, spec)?.primary : null) ?? "var(--primary)");

/** 9 个风格的色卡预览（3×3 网格） */
const stylePreviews = $derived(
  MC_STYLES.map((s) => ({
    style: s,
    label: t(styleKey(s)),
    colors: panelOpened ? styleColors(s, hue, dark, spec) : null,
  })),
);

function setTextureOpacityPercent(value: number): void {
  textureOpacity = value / 100;
}
</script>

{#snippet textureArt(preset: TexturePreset)}
	{#if preset === "starlight"}
		<svg class="ds-tex-svg" viewBox="0 0 130 56" fill="none" aria-hidden="true">
			<path d="M22 6 Q22 17 11 17 Q22 17 22 28 Q22 17 33 17 Q22 17 22 6 Z" fill="currentColor" opacity="0.95" />
			<path d="M88 30 Q88 38 80 38 Q88 38 88 46 Q88 38 96 38 Q88 38 88 30 Z" fill="currentColor" opacity="0.8" />
			<path d="M60 8v12M54 14h12M112 8v9M107.5 12.5h9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.85" />
			<circle cx="44" cy="42" r="1.8" fill="currentColor" opacity="0.75" />
			<circle cx="104" cy="20" r="1.5" fill="currentColor" opacity="0.65" />
			<circle cx="124" cy="44" r="1.8" fill="currentColor" opacity="0.6" />
			<circle cx="10" cy="46" r="1.4" fill="currentColor" opacity="0.55" />
		</svg>
	{:else if preset === "cyber-dots"}
		<svg class="ds-tex-svg" viewBox="0 0 130 56" fill="none" aria-hidden="true">
			<circle cx="14" cy="14" r="1.9" fill="currentColor" />
			<circle cx="52" cy="10" r="1.5" fill="currentColor" opacity="0.85" />
			<circle cx="96" cy="16" r="1.9" fill="currentColor" />
			<circle cx="118" cy="42" r="1.5" fill="currentColor" opacity="0.85" />
			<circle cx="26" cy="44" r="1.5" fill="currentColor" opacity="0.85" />
			<circle cx="74" cy="38" r="1.9" fill="currentColor" />
			<circle cx="42" cy="30" r="1.1" fill="currentColor" opacity="0.7" />
			<path d="M70 21v10M65 26h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
			<path d="M12 48H6v-6M122 8h-6v6" stroke="currentColor" stroke-width="1.4" opacity="0.7" />
		</svg>
	{:else if preset === "topography" || preset === "geometric"}
		<span class={`ds-tex-art ds-tex-art--${preset}`}></span>
	{:else if preset === "sakura"}
		<svg class="ds-tex-svg" viewBox="0 0 130 56" fill="none" aria-hidden="true">
			<g transform="translate(24, 24) rotate(25) scale(1.05)"><path d="M 0 0 C -5 -8 -8 -16 -3 -22 C -1 -24 0 -22.5 0 -21 C 0 -22.5 1 -24 3 -22 C 8 -16 5 -8 0 0 Z" fill="currentColor" opacity="0.95" /></g>
			<g transform="translate(72, 16) rotate(-35) scale(0.85)"><path d="M 0 0 C -5 -8 -8 -16 -3 -22 C -1 -24 0 -22.5 0 -21 C 0 -22.5 1 -24 3 -22 C 8 -16 5 -8 0 0 Z" fill="currentColor" opacity="0.8" /></g>
			<g transform="translate(106, 30) rotate(65) scale(1)"><path d="M 0 0 C -5 -8 -8 -16 -3 -22 C -1 -24 0 -22.5 0 -21 C 0 -22.5 1 -24 3 -22 C 8 -16 5 -8 0 0 Z" fill="currentColor" opacity="0.9" /></g>
			<g transform="translate(48, 48) rotate(-15) scale(0.9)"><path d="M 0 0 C -5 -8 -8 -16 -3 -22 C -1 -24 0 -22.5 0 -21 C 0 -22.5 1 -24 3 -22 C 8 -16 5 -8 0 0 Z" fill="currentColor" opacity="0.85" /></g>
			<g transform="translate(88, 50) rotate(40) scale(0.8)"><path d="M 0 0 C -5 -8 -8 -16 -3 -22 C -1 -24 0 -22.5 0 -21 C 0 -22.5 1 -24 3 -22 C 8 -16 5 -8 0 0 Z" fill="currentColor" opacity="0.75" /></g>
			<g transform="translate(124, 14) rotate(-55) scale(0.75)"><path d="M 0 0 C -5 -8 -8 -16 -3 -22 C -1 -24 0 -22.5 0 -21 C 0 -22.5 1 -24 3 -22 C 8 -16 5 -8 0 0 Z" fill="currentColor" opacity="0.7" /></g>
			<circle cx="60" cy="38" r="1.6" fill="currentColor" opacity="0.55" />
			<circle cx="14" cy="46" r="1.4" fill="currentColor" opacity="0.5" />
		</svg>
	{/if}
{/snippet}

<div
	id="display-setting"
	role="dialog"
	aria-label={t("displaySettings")}
	inert={!panelOpen}
	class={`float-panel float-panel-closed display-settings-panel absolute transition-all w-80 ${className}`}
	onkeydown={(event) => {
		if (event.key === "Escape") {
			event.stopPropagation();
			closePanel();
		}
	}}
>
	<div class="ds-header">
		<span class="ds-header-title">{t("displaySettings")}</span>
		<span class="ds-header-dot" style={`background: ${currentColor}`} aria-hidden="true"></span>
	</div>

	{#if panelTabs.length > 1}
		<div class="ds-tabs" role="tablist" aria-label={t("displaySettings")}>
			{#each panelTabs as tab (tab.value)}
				<button
					type="button"
					role="tab"
					id={`ds-tab-${tab.value}`}
					aria-selected={activeTab === tab.value}
					aria-controls={`ds-panel-${tab.value}`}
					tabindex={activeTab === tab.value ? 0 : -1}
					class={`ds-tab m3-state-layer${activeTab === tab.value ? " ds-tab--on" : ""}`}
					onclick={() => {
						activeTab = tab.value;
						bodyEl?.scrollTo({ top: 0 });
					}}
				>
					<Icon icon={tab.icon} />
					<span>{tab.label}</span>
				</button>
			{/each}
		</div>
	{/if}

	<div class="ds-body m3-scroll-contain" bind:this={bodyEl} role="tabpanel" id={`ds-panel-${activeTab}`} aria-labelledby={`ds-tab-${activeTab}`}>
		{#if activeTab === "color"}
			<div class="ds-group">
				<div class="ds-seg">
					<div class="ds-field">
						<span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:palette-outline-rounded" /></span>
						<span>{t("themeColor")}</span>
						<span class="ds-field-value">{hue}°</span>
					</div>
					<input
						type="range"
						class="ds-slider"
						min="0"
						max="360"
						step="1"
						aria-label={t("themeColor")}
						bind:value={hue}
						ondblclick={() => (hue = defaultHue)}
					/>
				</div>

				{#if displayConfig.colorStyle}
					<div class="ds-seg">
						<div class="ds-field">
							<span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:style-rounded" /></span>
							<span>{t("colorStyle")}</span>
						</div>
						<div class="ds-grid" role="radiogroup" aria-label={t("colorStyle")} onkeydown={handleGridKeydown}>
							{#each stylePreviews as preview (preview.style)}
								<button
									type="button"
									role="radio"
									aria-checked={style === preview.style}
									tabindex={style === preview.style ? 0 : -1}
									title={preview.label}
									aria-label={preview.label}
									class={`m3-style-cell m3-state-layer${style === preview.style ? " m3-style-cell--on" : ""}`}
									onclick={() => (style = preview.style)}
								>
									<span class="m3-style-cell__dots">
										<span class="m3-style-cell__dot" style={preview.colors ? `background: ${preview.colors.primary}` : undefined}></span>
										<span class="m3-style-cell__dot" style={preview.colors ? `background: ${preview.colors.secondary}` : undefined}></span>
										<span class="m3-style-cell__dot" style={preview.colors ? `background: ${preview.colors.tertiary}` : undefined}></span>
									</span>
									<span class="m3-style-cell__name">{preview.label}</span>
								</button>
							{/each}
						</div>
					</div>
				{/if}

				{#if displayConfig.colorSpec}
					<div class="ds-seg">
						<div class="ds-field">
							<span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:contrast" /></span>
							<span>{t("colorSpec")}</span>
						</div>
						<div class="ds-segmented" role="radiogroup" aria-label={t("colorSpec")}>
							{#each MC_SPECS as option (option)}
								<button
									type="button"
									role="radio"
									aria-checked={spec === option}
									tabindex={spec === option ? 0 : -1}
									class={`ds-segment m3-state-layer${spec === option ? " ds-segment--on" : ""}`}
									onclick={() => (spec = option)}
								>
									{#if spec === option}
										<span class="ds-segment__check" aria-hidden="true"><Icon icon="material-symbols:check" /></span>
									{/if}
									<span>{option === "2021" ? t("spec2021") : t("spec2025")}</span>
								</button>
							{/each}
						</div>
					</div>
				{/if}
			</div>
		{:else if activeTab === "background"}
			<div class="ds-group">
				{#if displayConfig.wallpaperMode}
					<div class="ds-seg">
						<div class="ds-field">
							<span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:wallpaper-rounded" /></span>
							<span>{t("wallpaperMode")}</span>
						</div>
						<div class="ds-segmented" role="radiogroup" aria-label={t("wallpaperMode")}>
							{#each wallpaperOptions as option (option.value)}
								<button
									type="button"
									role="radio"
									aria-checked={wallpaperMode === option.value}
									tabindex={wallpaperMode === option.value ? 0 : -1}
									class={`ds-segment m3-state-layer${wallpaperMode === option.value ? " ds-segment--on" : ""}`}
									onclick={() => (wallpaperMode = option.value)}
								>
									{#if wallpaperMode === option.value}
										<span class="ds-segment__check" aria-hidden="true"><Icon icon="material-symbols:check" /></span>
									{/if}
									<span>{option.label}</span>
								</button>
							{/each}
						</div>
					</div>
				{/if}

				{#if displayConfig.texture}
					<div class="ds-seg">
						<div class="ds-field">
							<span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:texture" /></span>
							<span>{t("texturePreset")}</span>
						</div>
						<div class="ds-grid" role="radiogroup" aria-label={t("texturePreset")} onkeydown={handleGridKeydown}>
							{#each textureOptions as option (option.value)}
								<button
									type="button"
									role="radio"
									aria-checked={texturePreset === option.value}
									tabindex={texturePreset === option.value ? 0 : -1}
									title={t(option.labelKey)}
									aria-label={t(option.labelKey)}
									class={`m3-style-cell ds-tex-cell m3-state-layer${texturePreset === option.value ? " m3-style-cell--on" : ""}`}
									onclick={() => (texturePreset = option.value)}
								>
									<span class="ds-tex-preview" aria-hidden="true">
										{#if option.value === "none"}
											<span class="ds-tex-none-icon"><Icon icon="material-symbols:block" /></span>
										{:else}
											{@render textureArt(option.value)}
										{/if}
									</span>
									<span class="m3-style-cell__name">{t(option.labelKey)}</span>
								</button>
							{/each}
						</div>
					</div>

					{#if texturePreset !== "none"}
						<div class="ds-seg">
							<div class="ds-field">
								<span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:open-in-full-rounded" /></span>
								<span>{t("textureScale")}</span>
								<span class="ds-field-value">{textureScale.toFixed(1)}×</span>
							</div>
							<input
								type="range"
								class="ds-slider"
								min={TEXTURE_SCALE_MIN}
								max={TEXTURE_SCALE_MAX}
								step="0.1"
								aria-label={t("textureScale")}
								value={textureScale}
								oninput={(event) => {
									textureScale = Math.round(Number(event.currentTarget.value) * 10) / 10;
								}}
								ondblclick={() => (textureScale = defaultTextureScale)}
							/>
						</div>
						<div class="ds-seg">
							<div class="ds-field">
								<span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:invert-colors" /></span>
								<span>{t("textureOpacity")}</span>
								<span class="ds-field-value">{textureOpacityPercent}%</span>
							</div>
							<input
								type="range"
								class="ds-slider"
								min="5"
								max="25"
								step="1"
								aria-label={t("textureOpacity")}
								value={textureOpacityPercent}
								oninput={(event) => setTextureOpacityPercent(Number(event.currentTarget.value))}
								ondblclick={() => (textureOpacity = defaultTextureOpacityForReset)}
							/>
						</div>
					{/if}
				{/if}
			</div>
		{:else}
			<div class="ds-group">
				{#if displayConfig.layoutMode}
					<div class="ds-seg">
						<div class="ds-field">
							<span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:view-agenda-outline-rounded" /></span>
							<span>{t("layoutMode")}</span>
						</div>
						<div class="ds-segmented" role="radiogroup" aria-label={t("layoutMode")}>
							{#each layoutOptions as option (option.value)}
								<button
									type="button"
									role="radio"
									aria-checked={postListMode === option.value}
									tabindex={postListMode === option.value ? 0 : -1}
									class={`ds-segment m3-state-layer${postListMode === option.value ? " ds-segment--on" : ""}`}
									onclick={() => (postListMode = option.value)}
								>
									{#if postListMode === option.value}
										<span class="ds-segment__check" aria-hidden="true"><Icon icon="material-symbols:check" /></span>
									{/if}
									<span>{option.label}</span>
								</button>
							{/each}
						</div>
					</div>
				{/if}

				{#if displayConfig.reduceMotion}
					<div class="ds-seg ds-seg--row">
						<div class="ds-field">
							<span class="ds-field-icon" aria-hidden="true"><Icon icon="material-symbols:motion-photos-off" /></span>
							<span>{t("reduceMotion")}</span>
						</div>
						<button
							type="button"
							role="switch"
							aria-checked={motionReduced}
							aria-label={t("reduceMotion")}
							class={`ds-switch m3-state-layer${motionReduced ? " ds-switch--on" : ""}`}
							onclick={() => (motionReduced = !motionReduced)}
						>
							<span class="ds-switch__thumb" aria-hidden="true">
								{#if motionReduced}
									<Icon icon="material-symbols:check" />
								{/if}
							</span>
						</button>
					</div>
				{/if}
			</div>
		{/if}
	</div>

	<div class="ds-footer">
		<div class="ds-reset-row">
			<button
				type="button"
				class="ds-reset m3-state-layer"
				disabled={!isDirty}
				aria-label={t("resetToDefault")}
				onclick={confirmReset}
			>
				<Icon icon="material-symbols:restart-alt-rounded" />
				<span>{t("resetToDefault")}</span>
			</button>
		</div>
	</div>
</div>

<style>
	.display-settings-panel {
		display: flex;
		flex-direction: column;
		max-height: calc(100dvh - 5rem);
		background: var(--surface-container);
		color: var(--on-surface);
		border-radius: var(--shape-corner-xl);
		box-shadow: var(--m3e-elevation-2);
		padding: var(--m3e-space-2);
		overflow: hidden;
	}

	.ds-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-shrink: 0;
		padding: var(--m3e-space-2) var(--m3e-space-3);
		margin-bottom: var(--m3e-space-1);
	}

	.ds-header-title {
		font: var(--m3e-type-title-medium);
		color: var(--on-surface);
	}

	.ds-header-dot {
		width: 1.25rem;
		height: 1.25rem;
		border-radius: var(--shape-corner-full);
		box-shadow: inset 0 0 0 1px var(--outline-variant);
	}

	.ds-tabs {
		display: flex;
		gap: var(--m3e-space-1);
		flex-shrink: 0;
		margin-bottom: var(--m3e-space-1);
		padding: 0 var(--m3e-space-1);
	}

	.ds-tab {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--m3e-space-2);
		flex: 1;
		min-height: 2.5rem;
		padding: 0 var(--m3e-space-2);
		border: none;
		border-radius: var(--shape-corner-full);
		background: transparent;
		color: var(--on-surface-variant);
		font: var(--m3e-type-label-large);
		cursor: pointer;
		--m3e-state-color: var(--on-surface);
	}

	.ds-tab--on {
		background: var(--secondary-container);
		color: var(--on-secondary-container);
		font-weight: 600;
		--m3e-state-color: var(--on-secondary-container);
	}

	.ds-tab :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
		flex-shrink: 0;
	}

	.ds-body {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding-top: var(--m3e-space-2);
		scrollbar-width: thin;
		scrollbar-color: var(--scrollbar-bg) transparent;
	}

	.ds-body::-webkit-scrollbar {
		width: 0.375rem;
	}

	.ds-body::-webkit-scrollbar-track {
		background: transparent;
	}

	.ds-body::-webkit-scrollbar-thumb {
		background: var(--scrollbar-bg);
		border-radius: var(--shape-corner-full);
	}

	/* M3E 连体分段列表：2dp 段缝、4dp 内圆角、组首尾 16dp 外圆角 */
	.ds-group {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.ds-seg {
		display: flex;
		flex-direction: column;
		gap: var(--m3e-space-3);
		padding: var(--m3e-space-4);
		border-radius: var(--shape-corner-xs);
		background: var(--surface-container-high);
	}

	.ds-group > .ds-seg:first-child {
		border-radius: var(--shape-corner-l) var(--shape-corner-l) var(--shape-corner-xs) var(--shape-corner-xs);
	}

	.ds-group > .ds-seg:last-child {
		border-radius: var(--shape-corner-xs) var(--shape-corner-xs) var(--shape-corner-l) var(--shape-corner-l);
	}

	.ds-seg--row {
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
		gap: var(--m3e-space-2);
	}

	.ds-field {
		display: flex;
		align-items: center;
		gap: var(--m3e-space-2);
		font: var(--m3e-type-label-large);
		color: var(--on-surface);
	}

	.ds-seg--row .ds-field {
		min-width: 0;
		flex: 1;
	}

	.ds-field-icon {
		display: inline-flex;
		flex-shrink: 0;
		color: var(--on-surface-variant);
	}

	.ds-field-icon :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
	}

	.ds-field-value {
		margin-left: auto;
		font: var(--m3e-type-body-medium);
		color: var(--on-surface-variant);
	}

	.ds-slider {
		width: 100%;
		height: 1.5rem;
		margin: 0;
		accent-color: var(--primary);
		cursor: pointer;
	}

	.ds-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--m3e-space-2);
	}

	.m3-style-cell {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--m3e-space-2);
		min-width: 0;
		padding: var(--m3e-space-3) var(--m3e-space-1);
		border: none;
		border-radius: var(--shape-corner-l);
		background: var(--surface-container-highest);
		color: var(--on-surface-variant);
		font: var(--m3e-type-label-small);
		cursor: pointer;
		user-select: none;
		--m3e-state-color: var(--on-surface);
		transition:
			border-radius var(--m3e-duration-medium) var(--m3e-easing-emphasized),
			background-color var(--m3e-duration-short) var(--m3e-easing-standard),
			color var(--m3e-duration-short) var(--m3e-easing-standard);
	}

	.m3-style-cell:active {
		border-radius: var(--shape-corner-s);
	}

	.m3-style-cell--on {
		background: var(--secondary-container);
		color: var(--on-secondary-container);
		border-radius: var(--shape-corner-xl);
		font-weight: 600;
		--m3e-state-color: var(--on-secondary-container);
	}

	.m3-style-cell__dots {
		display: flex;
		width: 2.75rem;
		height: 1.375rem;
		border-radius: var(--shape-corner-full);
		overflow: hidden;
		box-shadow: inset 0 0 0 1px var(--outline-variant);
		flex-shrink: 0;
	}

	.m3-style-cell__dot {
		flex: 1;
		height: 100%;
		display: block;
	}

	.m3-style-cell__name {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.ds-tex-cell {
		padding: var(--m3e-space-2) var(--m3e-space-1);
		font: var(--m3e-type-label-medium);
	}

	.ds-tex-preview {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 2.75rem;
		padding: var(--m3e-space-1);
		box-sizing: border-box;
		border-radius: var(--shape-corner-m);
		background: var(--surface-container-lowest);
		overflow: hidden;
		transition: border-radius var(--m3e-duration-medium) var(--m3e-easing-emphasized);
	}

	.m3-style-cell--on .ds-tex-preview {
		border-radius: var(--shape-corner-full);
	}

	.ds-tex-svg {
		display: block;
		width: 100%;
		height: 100%;
		color: var(--primary);
		opacity: 0.85;
	}

	.ds-tex-art {
		display: block;
		width: 100%;
		height: 100%;
		background: var(--primary);
		opacity: 0.85;
		-webkit-mask-repeat: repeat;
		mask-repeat: repeat;
		-webkit-mask-position: center;
		mask-position: center;
		-webkit-mask-size: var(--ds-tex-mask-size);
		mask-size: var(--ds-tex-mask-size);
	}

	.ds-tex-art--topography {
		-webkit-mask-image: var(--m3e-tex-mask-topography);
		mask-image: var(--m3e-tex-mask-topography);
		--ds-tex-mask-size: 64px 64px;
	}

	.ds-tex-art--geometric {
		-webkit-mask-image: var(--m3e-tex-mask-geometric);
		mask-image: var(--m3e-tex-mask-geometric);
		--ds-tex-mask-size: 64px 13px;
	}

	.ds-tex-none-icon {
		display: inline-flex;
	}

	.ds-tex-none-icon :global(svg) {
		width: 1.5rem;
		height: 1.5rem;
		color: var(--on-surface-variant);
	}

	.ds-segmented {
		display: flex;
		gap: 2px;
		width: 100%;
	}

	.ds-segment {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--m3e-space-2);
		flex: 1;
		min-height: 2.5rem;
		padding: 0 var(--m3e-space-3);
		border: none;
		border-radius: var(--shape-corner-s);
		background: var(--surface-container-highest);
		color: var(--on-surface);
		font: var(--m3e-type-label-large);
		cursor: pointer;
		--m3e-state-color: var(--on-surface);
		transition:
			border-radius var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate),
			background-color var(--m3e-duration-short) var(--m3e-easing-standard),
			color var(--m3e-duration-short) var(--m3e-easing-standard);
	}

	.ds-segment:first-child {
		border-start-start-radius: var(--shape-corner-full);
		border-end-start-radius: var(--shape-corner-full);
	}

	.ds-segment:last-child {
		border-start-end-radius: var(--shape-corner-full);
		border-end-end-radius: var(--shape-corner-full);
	}

	.ds-segment--on {
		background: var(--secondary-container);
		color: var(--on-secondary-container);
		border-radius: var(--shape-corner-s);
		font-weight: 600;
		--m3e-state-color: var(--on-secondary-container);
	}

	.ds-segment--on:first-child {
		border-start-start-radius: var(--shape-corner-full);
		border-end-start-radius: var(--shape-corner-full);
	}

	.ds-segment--on:last-child {
		border-start-end-radius: var(--shape-corner-full);
		border-end-end-radius: var(--shape-corner-full);
	}

	.ds-segment__check {
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.ds-segment__check :global(svg) {
		width: 1.125rem;
		height: 1.125rem;
	}

	.ds-switch {
		position: relative;
		display: inline-flex;
		align-items: center;
		flex-shrink: 0;
		width: 3.25rem;
		height: 2rem;
		padding: 0;
		border: 2px solid var(--outline);
		border-radius: var(--shape-corner-full);
		background: var(--surface-container-highest);
		cursor: pointer;
		--m3e-state-color: var(--on-surface);
		transition:
			background-color var(--m3e-duration-short) var(--m3e-easing-standard),
			border-color var(--m3e-duration-short) var(--m3e-easing-standard);
	}

	.ds-switch__thumb {
		position: absolute;
		top: 50%;
		left: 0.375rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1rem;
		height: 1rem;
		border-radius: var(--shape-corner-full);
		background: var(--outline);
		color: var(--on-primary);
		translate: 0 -50%;
		transition:
			translate var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate),
			width var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate),
			height var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate),
			background-color var(--m3e-duration-short) var(--m3e-easing-standard);
	}

	.ds-switch--on {
		background: var(--primary);
		border-color: var(--primary);
		--m3e-state-color: var(--primary);
	}

	.ds-switch--on .ds-switch__thumb {
		left: 0.375rem;
		width: 1.5rem;
		height: 1.5rem;
		background: var(--on-primary);
		translate: 1.125rem -50%;
	}

	.ds-switch__thumb :global(svg) {
		width: 1rem;
		height: 1rem;
	}

	.ds-footer {
		flex-shrink: 0;
		padding-top: var(--m3e-space-2);
	}

	.ds-reset-row {
		display: flex;
		padding: var(--m3e-space-3) var(--m3e-space-4);
		border-radius: var(--shape-corner-l);
		background: var(--surface-container-high);
	}

	.ds-reset {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--m3e-space-2);
		width: 100%;
		min-height: 2.5rem;
		padding: 0 var(--m3e-space-4);
		border: none;
		border-radius: var(--shape-corner-full);
		background: var(--secondary-container);
		color: var(--on-secondary-container);
		font: var(--m3e-type-label-large);
		font-weight: 600;
		cursor: pointer;
		--m3e-state-color: var(--on-secondary-container);
	}

	.ds-reset:disabled {
		opacity: 0.38;
		pointer-events: none;
	}

	.ds-reset :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
	}

	@media (prefers-reduced-motion: reduce) {
		.display-settings-panel * {
			transition: none !important;
		}
	}
</style>
