<script lang="ts">
/**
 * 全站搜索（共享壳层实现）。
 *
 * 实现参照上游 Shirone Search 有机体（桌面折叠胶囊 + 移动端面板）：
 * - 保留 #search-bar / #search-input-desktop / #search-switch / #search-panel 等
 *   AppLayout（旧 Layout 的点击外部关闭、TopAppBar 的 Pagefind 懒加载）依赖的钩子；
 * - Pagefind 运行时与保持一致：PROD 下调用 TopAppBar 注入的 window.__loadPagefind，
 *   监听 pagefindready / pagefindloaderror；无索引时显示本地化空态，而不是报错或假结果；
 * - ESC、点击外部与 Swup 跳转都会收起面板，本组件自包含，不依赖 AppLayout 脚本。
 */
import Icon from "@iconify/svelte";
import { onMount, tick } from "svelte";
import { type Locale, type TranslationKey, translate } from "@/crosscutting/i18n";

interface Props {
  locale: Locale;
  class?: string;
}

let { locale }: Props = $props();
const t = (key: TranslationKey) => translate(locale, key);

interface SearchResultItem {
  url: string;
  title: string;
  excerpt: string;
}

interface PagefindResultData {
  url: string;
  excerpt?: string;
  meta?: { title?: string };
}

interface PagefindResponse {
  results: Array<{ data: () => Promise<PagefindResultData> }>;
}

interface PagefindLike {
  search: (keyword: string) => Promise<PagefindResponse>;
}

declare global {
  interface Window {
    pagefind?: PagefindLike;
    __loadPagefind?: () => Promise<unknown>;
  }
}

type SearchSurface = "desktop" | "mobile";

const searchTokens = { desktop: 0, mobile: 0 };

let keywordDesktop = $state("");
let keywordMobile = $state("");
let desktopExpanded = $state(false);
let panelOpen = $state(false);
let currentSurface = $state<SearchSurface>("mobile");
let desktopResults = $state<SearchResultItem[]>([]);
let mobileResults = $state<SearchResultItem[]>([]);
let initialized = $state(false);
/** null = 尚未探测；false = 当前站点没有可用 Pagefind 索引。 */
let indexState = $state<boolean | null>(null);
let loading = $state(false);

let desktopInput = $state<HTMLInputElement>();
let mobileInput = $state<HTMLInputElement>();
let desktopBlurTimer: ReturnType<typeof setTimeout> | undefined;

const currentQuery = $derived(currentSurface === "desktop" ? keywordDesktop : keywordMobile);
const rawResults = $derived(currentSurface === "desktop" ? desktopResults : mobileResults);
const panelResults = $derived(
  rawResults.map((result) => ({
    url: result.url,
    title: result.title,
    excerpt: result.excerpt,
  })),
);

const emptyMessage = $derived.by(() => {
  if (!panelOpen || loading || panelResults.length > 0) return "";
  if (indexState === false) return t("searchUnavailable");
  if (currentQuery.trim() === "") return t("searchHint");
  return t("searchNoResults");
});

async function ensurePagefind(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (typeof window.pagefind?.search === "function") {
    indexState = true;
    initialized = true;
    return true;
  }
  if (typeof window.__loadPagefind === "function") {
    loading = true;
    try {
      await window.__loadPagefind();
    } catch {
      // TopAppBar 的加载器会自行派发 pagefindloaderror；下方按实际可用性收口。
    } finally {
      loading = false;
    }
  }
  const available = typeof window.pagefind?.search === "function";
  indexState = available;
  initialized = true;
  return available;
}

function setPanelOpen(next: boolean): void {
  panelOpen = next;
  if (!next) {
    searchTokens.desktop += 1;
    searchTokens.mobile += 1;
  }
}

async function search(keyword: string, surface: SearchSurface): Promise<void> {
  const token = ++searchTokens[surface];
  const query = keyword.trim();
  currentSurface = surface;

  if (!query) {
    if (surface === "desktop") {
      desktopResults = [];
      if (currentSurface === "desktop") setPanelOpen(false);
    } else {
      mobileResults = [];
      // 移动端清空输入时保持面板开启，展示输入提示。
    }
    return;
  }
  if (!initialized) return;

  const available = await ensurePagefind();
  if (token !== searchTokens[surface]) return;
  if (!available || !window.pagefind) {
    if (surface === "desktop") {
      desktopResults = [];
      if (token === searchTokens.desktop) setPanelOpen(true);
    } else {
      mobileResults = [];
    }
    return;
  }

  loading = true;
  try {
    const response = await window.pagefind.search(query);
    const data = await Promise.all(response.results.map((item) => item.data()));
    if (token !== searchTokens[surface]) return;
    const results: SearchResultItem[] = data.map((item) => ({
      url: item.url,
      title: item.meta?.title || item.url,
      excerpt: item.excerpt ?? "",
    }));
    if (surface === "desktop") {
      desktopResults = results;
      if (token === searchTokens.desktop && currentSurface === "desktop") {
        setPanelOpen(results.length > 0 || indexState === false);
      }
    } else {
      mobileResults = results;
    }
  } catch (error) {
    if (token !== searchTokens[surface]) return;
    console.error("Search error:", error);
    if (surface === "desktop") desktopResults = [];
    else mobileResults = [];
    if (surface === "desktop" && token === searchTokens.desktop) setPanelOpen(true);
  } finally {
    if (token === searchTokens[surface]) loading = false;
  }
}

// 输入变化即查询（与旧版响应式语句等价）；initialize 之前不触发。
$effect(() => {
  const value = keywordDesktop;
  if (!initialized) return;
  void search(value, "desktop");
});

$effect(() => {
  const value = keywordMobile;
  if (!initialized) return;
  void search(value, "mobile");
});

function expandDesktop(): void {
  desktopExpanded = true;
  void tick().then(() => desktopInput?.focus());
}

function collapseDesktop(): void {
  desktopExpanded = false;
  if (currentSurface === "desktop") setPanelOpen(false);
}

function handleDesktopFocus(): void {
  clearTimeout(desktopBlurTimer);
  currentSurface = "desktop";
  void ensurePagefind().then(() => {
    if (keywordDesktop.trim()) void search(keywordDesktop, "desktop");
  });
}

function handleDesktopBlur(): void {
  // 延迟折叠，允许先点击搜索结果 / 面板内容。
  clearTimeout(desktopBlurTimer);
  desktopBlurTimer = setTimeout(() => {
    collapseDesktop();
  }, 200);
}

function handleDesktopEnter(): void {
  clearTimeout(desktopBlurTimer);
  if (!desktopExpanded) expandDesktop();
  else desktopInput?.focus();
}

function handleDesktopLeave(): void {
  if (!desktopExpanded) return;
  desktopInput?.blur();
}

function togglePanel(): void {
  if (panelOpen && currentSurface === "mobile") {
    setPanelOpen(false);
    return;
  }
  currentSurface = "mobile";
  setPanelOpen(true);
  void ensurePagefind().then(() => {
    if (keywordMobile.trim()) void search(keywordMobile, "mobile");
  });
  void tick().then(() => mobileInput?.focus());
}

function closePanel(): void {
  setPanelOpen(false);
}

onMount(() => {
  const onPagefindReady = () => {
    indexState = true;
    initialized = true;
    if (keywordDesktop.trim()) void search(keywordDesktop, "desktop");
    if (keywordMobile.trim()) void search(keywordMobile, "mobile");
  };
  const onPagefindError = () => {
    indexState = false;
    initialized = true;
  };
  const dismiss = () => {
    setPanelOpen(false);
  };
  const onDocumentClick = (event: MouseEvent) => {
    if (!panelOpen) return;
    const target = event.target;
    if (!(target instanceof Node)) return;
    for (const id of ["search-panel", "search-bar", "search-switch"]) {
      const element = document.getElementById(id);
      if (element === target || element?.contains(target)) return;
    }
    setPanelOpen(false);
  };
  const onDocumentKeydown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !panelOpen || event.defaultPrevented) return;
    setPanelOpen(false);
    const focusTarget = currentSurface === "desktop" ? desktopInput : document.getElementById("search-switch");
    focusTarget?.focus();
  };

  document.addEventListener("pagefindready", onPagefindReady);
  document.addEventListener("pagefindloaderror", onPagefindError);
  document.addEventListener("swup:visit:start", dismiss);
  document.addEventListener("click", onDocumentClick);
  document.addEventListener("keydown", onDocumentKeydown);

  return () => {
    clearTimeout(desktopBlurTimer);
    document.removeEventListener("pagefindready", onPagefindReady);
    document.removeEventListener("pagefindloaderror", onPagefindError);
    document.removeEventListener("swup:visit:start", dismiss);
    document.removeEventListener("click", onDocumentClick);
    document.removeEventListener("keydown", onDocumentKeydown);
    setPanelOpen(false);
  };
});
</script>

<!-- 桌面搜索：折叠胶囊搜索条（40px 图标按钮，悬停或点击展开为 w-48 输入条） -->
<div id="search-bar" class="search-bar hidden lg:block relative w-10 h-10 shrink-0">
	<div
		class="top-app-bar__search-shell search-bar__shell m3-state-layer absolute right-0 top-0 flex items-center overflow-hidden rounded-full h-10"
		class:top-app-bar__search-shell--expanded={desktopExpanded}
		class:search-bar__shell--expanded={desktopExpanded}
		data-expanded={desktopExpanded ? "true" : "false"}
		onclick={() => {
			if (!desktopExpanded) expandDesktop();
		}}
		onmouseenter={handleDesktopEnter}
		onmouseleave={handleDesktopLeave}
	>
		<button
			type="button"
			id="search-desktop-trigger"
			class="search-bar__icon-button m3-state-layer"
			aria-label={t("search")}
			aria-expanded={desktopExpanded}
			aria-controls="search-input-desktop"
			onclick={(event) => {
				event.stopPropagation();
				expandDesktop();
			}}
		>
			<Icon icon="material-symbols:search" />
		</button>
		<input
			bind:this={desktopInput}
			id="search-input-desktop"
			name="search-desktop"
			type="search"
			autocomplete="off"
			placeholder={t("search")}
			aria-label={t("search")}
			bind:value={keywordDesktop}
			tabindex={desktopExpanded ? 0 : -1}
			onfocus={handleDesktopFocus}
			onblur={handleDesktopBlur}
		/>
	</div>
</div>

<!-- 手机 / 平板：面板开关 -->
<button
	type="button"
	id="search-switch"
	class="search-switch m3-state-layer"
	aria-label={t("searchPanel")}
	aria-haspopup="dialog"
	aria-expanded={panelOpen}
	aria-controls="search-panel"
	onclick={togglePanel}
>
	<Icon icon="material-symbols:search" />
</button>

<!-- 搜索结果面板（桌面与移动共用；移动端含面板内搜索输入） -->
<div
	id="search-panel"
	role="dialog"
	aria-label={t("searchPanel")}
	class="float-panel search-panel absolute top-20 left-4 right-4 md:left-[unset] md:w-[30rem]"
	class:float-panel-closed={!panelOpen}
>
	<div class="search-panel__input">
		<Icon icon="material-symbols:search" />
		<input
			bind:this={mobileInput}
			id="search-input-mobile"
			name="search-mobile"
			type="search"
			autocomplete="off"
			placeholder={t("search")}
			aria-label={t("search")}
			bind:value={keywordMobile}
			onfocus={() => {
				currentSurface = "mobile";
				void ensurePagefind();
			}}
		/>
	</div>

	{#if panelResults.length > 0}
		<div class="search-panel__results">
			{#each panelResults as item (item.url)}
				<a class="search-panel__item" href={item.url}>
					<span class="search-panel__title">
						{item.title}
						<Icon icon="fa7-solid:chevron-right" />
					</span>
					{#if item.excerpt}
						<span class="search-panel__excerpt">{@html item.excerpt}</span>
					{/if}
				</a>
			{/each}
		</div>
	{:else if emptyMessage}
		<p class="search-panel__empty" role="status">{emptyMessage}</p>
	{/if}
</div>

<style>
	.search-bar {
		display: none;
	}

	@media (min-width: 1024px) {
		.search-bar {
			display: block;
		}
	}

	.search-bar__shell {
		width: 2.5rem;
		background: transparent;
		transition:
			width var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate),
			background-color var(--m3e-duration-short) var(--m3e-easing-standard);
	}

	.search-bar__shell--expanded {
		width: 12rem;
		background: var(--surface-container-high);
	}

	.search-bar__icon-button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		width: 2.5rem;
		height: 2.5rem;
		padding: 0;
		border: none;
		border-radius: var(--shape-corner-full);
		background: transparent;
		color: var(--on-surface);
		cursor: pointer;
		--m3e-state-color: var(--on-surface);
		transition: color var(--m3e-duration-short) var(--m3e-easing-standard);
	}

	.search-bar__icon-button :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
	}

	.search-bar__shell--expanded .search-bar__icon-button {
		color: var(--on-surface-variant);
	}

	.search-bar__shell input {
		height: 100%;
		width: 0;
		min-width: 0;
		padding: 0;
		border: none;
		background: transparent;
		color: var(--on-surface);
		caret-color: var(--primary);
		font: var(--m3e-type-body-medium);
		outline: none;
		opacity: 0;
		pointer-events: none;
		transition:
			width var(--m3e-duration-medium) var(--m3e-easing-emphasized-decelerate),
			opacity var(--m3e-duration-short) var(--m3e-easing-standard);
	}

	.search-bar__shell--expanded input {
		width: 8rem;
		padding-left: 0.5rem;
		padding-right: 0.75rem;
		opacity: 1;
		pointer-events: auto;
	}

	.search-bar__shell input::placeholder {
		color: var(--on-surface-variant);
	}

	.search-switch {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		width: 2.5rem;
		height: 2.5rem;
		padding: 0;
		border: none;
		border-radius: var(--shape-corner-full);
		background: transparent;
		color: var(--on-surface);
		cursor: pointer;
		--m3e-state-color: var(--on-surface);
		--m3e-focus-outline: var(--on-surface);
	}

	.search-switch :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
	}

	@media (min-width: 1024px) {
		.search-switch {
			display: none;
		}
	}

	.search-panel {
		position: absolute;
		top: 5rem;
		left: 1rem;
		right: 1rem;
		display: flex;
		flex-direction: column;
		width: min(30rem, calc(100vw - 1.5rem));
		min-width: 0;
		max-width: calc(100vw - 1.5rem);
		box-sizing: border-box;
		padding: 0.5rem;
		border-radius: var(--shape-corner-l);
		background: var(--float-panel-bg);
		color: var(--on-surface);
		box-shadow: var(--m3e-elevation-3);
		max-height: min(36rem, calc(100dvh - 5.5rem));
		overflow-y: auto;
		overflow-x: hidden;
		overscroll-behavior: contain;
		z-index: 70;
	}

	@media (min-width: 768px) {
		.search-panel {
			left: auto;
			right: 1rem;
		}
	}

	.search-panel__input {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex: 0 0 2.75rem;
		height: 2.75rem;
		margin-bottom: 0.25rem;
		padding: 0 0.875rem;
		border-radius: var(--shape-corner-full);
		background: var(--surface-container-high);
	}

	.search-panel__input :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
		flex-shrink: 0;
		color: var(--on-surface-variant);
	}

	.search-panel__input input {
		flex: 1;
		min-width: 0;
		height: 100%;
		border: none;
		background: transparent;
		color: var(--on-surface);
		font: var(--m3e-type-body-small);
		outline: none;
		caret-color: var(--primary);
	}

	.search-panel__input input::placeholder {
		color: var(--on-surface-variant);
	}

	@media (min-width: 1024px) {
		.search-panel__input {
			display: none;
		}
	}

	.search-panel__results {
		display: flex;
		flex-direction: column;
	}

	.search-panel__item {
		display: block;
		padding: var(--m3e-space-2) var(--m3e-space-3);
		border-radius: var(--shape-corner-m);
		text-decoration: none;
		min-width: 0;
		transition: background-color var(--m3e-duration-short) var(--m3e-easing-standard);
	}

	.search-panel__item:hover {
		background: color-mix(in oklab, var(--on-surface) 8%, transparent);
	}

	.search-panel__item + .search-panel__item {
		margin-top: 0.125rem;
	}

	.search-panel__title {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		font: var(--m3e-type-body-large);
		font-weight: 700;
		color: var(--on-surface);
		max-width: 100%;
		transition: color var(--m3e-duration-short) var(--m3e-easing-standard);
	}

	.search-panel__item:hover .search-panel__title {
		color: var(--primary);
	}

	.search-panel__title :global(svg) {
		width: 0.75rem;
		height: 0.75rem;
		flex: 0 0 auto;
		color: var(--primary);
		transform: translateX(0.25rem);
	}

	.search-panel__excerpt {
		display: block;
		margin-top: 0.125rem;
		max-width: 100%;
		overflow-wrap: anywhere;
		font: var(--m3e-type-body-small);
		color: var(--on-surface-variant);
	}

	.search-panel__excerpt :global(mark) {
		background: transparent;
		color: var(--primary);
	}

	.search-panel__empty {
		margin: 0;
		padding: var(--m3e-space-6) var(--m3e-space-4);
		text-align: center;
		font: var(--m3e-type-body-medium);
		color: var(--on-surface-variant);
	}

	@media (prefers-reduced-motion: reduce) {
		.search-bar__shell,
		.search-bar__shell input,
		.search-panel__item,
		.search-panel__title {
			transition: none;
		}
	}
</style>
