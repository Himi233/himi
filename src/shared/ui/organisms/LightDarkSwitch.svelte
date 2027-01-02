<script lang="ts">
/**
 * 明暗模式切换（共享壳层实现）。
 *
 * 实现参照上游 Shirone LightDarkSwitch：
 * - 桌面（≥1024px）点击打开菜单三选一，手机 / 平板点击按 亮 → 暗 → 自动 循环；
 * - 主题写入与 DOM 同步全部走当前 setting-utils（setTheme / applyThemeToDocument），
 *   即 class="dark"、data-theme、localStorage "theme" 与 himi:theme-change 事件；
 * - 菜单自包含：ESC、点击外部关闭，不再依赖旧 Menu 原子。
 */
import Icon from "@iconify/svelte";
import { onMount } from "svelte";
import { type Locale, type TranslationKey, translate } from "@/crosscutting/i18n";
import { AUTO_MODE, DARK_MODE, LIGHT_MODE, THEME_CHANGE_EVENT, type ThemeMode } from "@/crosscutting/site/constants";
import { applyThemeToDocument, getStoredTheme, setTheme } from "@/crosscutting/theme/setting-utils";

interface Props {
  locale: Locale;
  class?: string;
}

let { locale }: Props = $props();
const t = (key: TranslationKey) => translate(locale, key);

let mode = $state<ThemeMode>(AUTO_MODE);
let menuOpen = $state(false);
let isDesktop = $state(false);
let menuEl = $state<HTMLDivElement>();
let buttonEl = $state<HTMLButtonElement>();

const seq: readonly ThemeMode[] = [LIGHT_MODE, DARK_MODE, AUTO_MODE];

const modeIcons: Record<ThemeMode, string> = {
  light: "material-symbols:wb-sunny-outline-rounded",
  dark: "material-symbols:dark-mode-outline-rounded",
  auto: "material-symbols:radio-button-partial-outline",
};

const modeOptions: readonly { value: ThemeMode; labelKey: TranslationKey }[] = [
  { value: LIGHT_MODE, labelKey: "lightMode" },
  { value: DARK_MODE, labelKey: "darkMode" },
  { value: AUTO_MODE, labelKey: "systemMode" },
];

function switchScheme(newMode: ThemeMode): void {
  mode = newMode;
  setTheme(newMode);
  menuOpen = false;
}

function toggleScheme(): void {
  const index = seq.indexOf(mode);
  switchScheme(seq[(index + 1) % seq.length] ?? AUTO_MODE);
}

function onMainButtonClick(): void {
  if (isDesktop) {
    menuOpen = !menuOpen;
  } else {
    toggleScheme();
  }
}

function closeMenu(restoreFocus = false): void {
  if (!menuOpen) return;
  menuOpen = false;
  if (restoreFocus) buttonEl?.focus();
}

onMount(() => {
  mode = getStoredTheme();
  applyThemeToDocument(mode);

  const darkModePreference = window.matchMedia("(prefers-color-scheme: dark)");
  const onSchemeChange = () => {
    applyThemeToDocument(mode);
  };
  darkModePreference.addEventListener("change", onSchemeChange);

  const desktopQuery = window.matchMedia("(min-width: 1024px)");
  isDesktop = desktopQuery.matches;
  const onDesktopChange = (event: MediaQueryListEvent) => {
    isDesktop = event.matches;
    if (!event.matches) menuOpen = false;
  };
  desktopQuery.addEventListener("change", onDesktopChange);

  // 其它入口（或跨标签页）改写主题后保持图标状态一致。
  const onThemeChange = () => {
    mode = getStoredTheme();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === "theme") mode = getStoredTheme();
  };
  window.addEventListener(THEME_CHANGE_EVENT, onThemeChange);
  window.addEventListener("storage", onStorage);

  const onDocumentClick = (event: MouseEvent) => {
    if (!menuOpen) return;
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (menuEl?.contains(target) || buttonEl?.contains(target)) return;
    closeMenu();
  };
  const onDocumentKeydown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && menuOpen) {
      event.preventDefault();
      closeMenu(true);
    }
  };
  document.addEventListener("click", onDocumentClick);
  document.addEventListener("keydown", onDocumentKeydown);

  return () => {
    darkModePreference.removeEventListener("change", onSchemeChange);
    desktopQuery.removeEventListener("change", onDesktopChange);
    window.removeEventListener(THEME_CHANGE_EVENT, onThemeChange);
    window.removeEventListener("storage", onStorage);
    document.removeEventListener("click", onDocumentClick);
    document.removeEventListener("keydown", onDocumentKeydown);
  };
});
</script>

<!-- z-50 make the menu higher than other float panels -->
<div class="theme-switch relative z-50 flex h-10 w-10 shrink-0 items-center justify-center">
	<button
		bind:this={buttonEl}
		type="button"
		id="scheme-switch"
		aria-label={t("lightDarkMode")}
		aria-haspopup="menu"
		aria-expanded={menuOpen}
		aria-controls="theme-menu"
		class="theme-switch__button m3-state-layer relative inline-flex items-center justify-center rounded-full h-10 w-10 border-none cursor-pointer select-none text-[var(--on-surface)]"
		style="font-size: 1.25rem; line-height: 1; --m3e-state-color: var(--on-surface); --m3e-focus-outline: var(--on-surface);"
		onclick={onMainButtonClick}
	>
		<span class="absolute transition-opacity" class:opacity-0={mode !== LIGHT_MODE}>
			<Icon icon={modeIcons.light} />
		</span>
		<span class="absolute transition-opacity" class:opacity-0={mode !== DARK_MODE}>
			<Icon icon={modeIcons.dark} />
		</span>
		<span class="absolute transition-opacity" class:opacity-0={mode !== AUTO_MODE}>
			<Icon icon={modeIcons.auto} />
		</span>
	</button>

	<div
		bind:this={menuEl}
		id="theme-menu"
		class="theme-menu absolute top-11 right-0"
		class:closed={!menuOpen}
		role="menu"
		aria-label={t("lightDarkMode")}
	>
		{#each modeOptions as option (option.value)}
			<button
				type="button"
				role="menuitemradio"
				aria-checked={mode === option.value}
				tabindex={menuOpen ? 0 : -1}
				class="theme-menu__item m3-state-layer"
				class:selected={mode === option.value}
				onclick={() => switchScheme(option.value)}
			>
				<Icon icon={modeIcons[option.value]} />
				<span>{t(option.labelKey)}</span>
			</button>
		{/each}
	</div>
</div>

<style>
	.theme-switch__button {
		background: transparent;
		color: var(--on-surface);
	}

	.theme-switch__button :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
	}

	.theme-menu {
		display: none;
		z-index: 60;
		min-width: 7rem;
		max-width: 17.5rem;
		width: max-content;
		padding: var(--m3e-space-2) var(--m3e-space-1);
		border-radius: 24px;
		background: var(--surface-container-low);
		color: var(--on-surface);
		box-shadow: var(--m3e-elevation-2);
		max-height: 20rem;
		overflow-y: auto;
		transform-origin: top right;
		transform: scale(1);
		transition:
			opacity var(--m3e-duration-short) var(--m3e-easing-standard),
			transform var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate),
			visibility var(--m3e-duration-medium);
	}

	@media (min-width: 1024px) {
		.theme-menu {
			display: block;
		}
	}

	.theme-menu.closed {
		visibility: hidden;
		opacity: 0;
		transform: scale(0.8);
		pointer-events: none;
		transition:
			opacity var(--m3e-duration-short) var(--m3e-easing-standard),
			transform var(--m3e-duration-short) var(--m3e-easing-emphasized-accelerate),
			visibility var(--m3e-duration-short);
	}

	.theme-menu__item {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		min-height: 3rem;
		padding: 0 var(--m3e-space-4);
		border: none;
		border-radius: var(--shape-corner-m);
		background: transparent;
		color: var(--on-surface);
		font: var(--m3e-type-label-large);
		text-align: left;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		cursor: pointer;
		--m3e-state-color: var(--on-surface);
		transition: background-color var(--m3e-duration-short) var(--m3e-easing-standard);
	}

	.theme-menu__item :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
		flex-shrink: 0;
	}

	.theme-menu__item:focus-visible {
		outline: 2px solid var(--primary);
		outline-offset: -2px;
	}

	.theme-menu__item:first-child:not(.selected) {
		border-top-left-radius: 20px;
	}

	.theme-menu__item:last-child:not(.selected) {
		border-bottom-right-radius: 20px;
	}

	.theme-menu__item.selected {
		background: var(--tertiary-container);
		color: var(--on-tertiary-container);
		border-radius: var(--shape-corner-full);
		--m3e-state-color: var(--on-tertiary-container);
	}

	@media (prefers-reduced-motion: reduce) {
		.theme-menu,
		.theme-menu.closed,
		.theme-menu__item,
		.theme-switch__button span {
			transition: none;
		}
	}
</style>
