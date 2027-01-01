<script lang="ts">
import { onMount } from "svelte";
import Icon from "@/shared/ui/atoms/Icon.svelte";
import type { ToolsPageData, ToolView } from "../use-cases/get-tools-page";

interface Props {
  data: ToolsPageData;
}

let { data }: Props = $props();
let query = $state("");
let selectedCategory = $state("");
let restored = $state(false);

const activeCategories = $derived(
  data.categories.filter((category) => data.tools.some((tool) => tool.category === category.key)),
);

function matches(tool: ToolView, needle: string): boolean {
  if (needle === "") return true;
  const haystack = [
    tool.title,
    tool.summary,
    tool.categoryLabel,
    tool.phaseLabel,
    tool.year ?? "",
    ...tool.technologies,
  ]
    .join(" ")
    .toLocaleLowerCase();
  return haystack.includes(needle);
}

const filteredTools = $derived(
  data.tools.filter((tool) => {
    if (selectedCategory !== "" && tool.category !== selectedCategory) return false;
    return matches(tool, query.trim().toLocaleLowerCase());
  }),
);

onMount(() => {
  const params = new URL(window.location.href).searchParams;
  const category = params.get("category");
  if (category !== null && data.categories.some((item) => item.key === category)) {
    selectedCategory = category;
  }
  query = params.get("q") ?? "";
  restored = true;
});

$effect(() => {
  if (!restored) return;
  const url = new URL(window.location.href);
  const value = query.trim();
  if (value === "") url.searchParams.delete("q");
  else url.searchParams.set("q", value);
  if (selectedCategory === "") url.searchParams.delete("category");
  else url.searchParams.set("category", selectedCategory);
  window.history.replaceState(window.history.state, "", url);
});

function selectCategory(key: string): void {
  selectedCategory = selectedCategory === key ? "" : key;
}

function clearQuery(): void {
  query = "";
}
</script>

<section class="tools-catalog" aria-labelledby="tools-heading">
  <header class="tools-catalog__header">
    <span class="tools-catalog__icon" aria-hidden="true">
      <Icon icon="material-symbols:deployed-code-outline-rounded" />
    </span>
    <div>
      <h2 id="tools-heading">{data.title}</h2>
      <p>{data.description}</p>
    </div>
  </header>

  {#if activeCategories.length > 1}
    <div class="tool-chips" role="group" aria-label={data.filterLabel}>
      <button
        type="button"
        class="tool-chip"
        class:tool-chip--selected={selectedCategory === ""}
        aria-pressed={selectedCategory === ""}
        onclick={() => (selectedCategory = "")}
      >
        {#if selectedCategory === ""}
          <Icon icon="material-symbols:check" />
        {/if}
        <span>{data.filterAllLabel}</span>
      </button>
      {#each activeCategories as category (category.key)}
        {@const selected = selectedCategory === category.key}
        <button
          type="button"
          class="tool-chip"
          class:tool-chip--selected={selected}
          aria-pressed={selected}
          onclick={() => selectCategory(category.key)}
        >
          {#if selected}
            <Icon icon="material-symbols:check" />
          {:else if category.icon}
            <Icon icon={category.icon} />
          {/if}
          <span>{category.label}</span>
        </button>
      {/each}
    </div>
  {/if}

  <div class="tools-toolbar">
    <label class="tools-search">
      <span class="sr-only">{data.searchLabel}</span>
      <Icon icon="material-symbols:search-rounded" />
      <input type="search" bind:value={query} placeholder={data.searchPlaceholder} />
      {#if query !== ""}
        <button type="button" class="tools-search__clear" aria-label={data.clearLabel} onclick={clearQuery}>
          <Icon icon="material-symbols:close-rounded" />
        </button>
      {/if}
    </label>
    <span class="tools-count" aria-live="polite">{filteredTools.length} {data.countLabel}</span>
  </div>

  {#if data.tools.length === 0}
    <p class="tools-empty">
      <Icon icon="material-symbols:folder-off-outline-rounded" />
      <span>{data.emptyLabel}</span>
    </p>
  {:else if filteredTools.length === 0}
    <p class="tools-empty">
      <Icon icon="material-symbols:folder-off-outline-rounded" />
      <span>{data.noResultsLabel}</span>
    </p>
  {:else}
    <ul class="tool-grid" aria-live="polite">
      {#each filteredTools as tool (tool.key)}
        <li>
          <article class="tool-card">
            <div class="tool-card__top">
              <span class="tool-card__icon" aria-hidden="true">
                <Icon icon={tool.icon ?? "material-symbols:widgets-outline-rounded"} />
              </span>
              <div class="tool-card__title">
                <h3>{tool.title}</h3>
                <p>{tool.categoryLabel}{#if tool.year} · {tool.year}{/if}</p>
              </div>
              {#if tool.featured}
                <span class="tool-card__featured" aria-label={data.featuredLabel} title={data.featuredLabel}>★</span>
              {/if}
            </div>
            <p class="tool-card__summary">{tool.summary}</p>
            {#if tool.technologies.length > 0}
              <ul class="tool-card__tags">
                {#each tool.technologies as technology (technology)}
                  <li>{technology}</li>
                {/each}
              </ul>
            {/if}
            <div class="tool-card__footer">
              <span class="tool-card__phase">{tool.phaseLabel}</span>
              {#if tool.website}
                <a href={tool.website} target="_blank" rel="noopener noreferrer">
                  {data.visitLabel}
                  <span aria-hidden="true">↗</span>
                </a>
              {/if}
            </div>
          </article>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
.tools-catalog {
  box-sizing: border-box;
  width: 100%;
  padding: 1.25rem 1.5rem;
  overflow: hidden;
  border-radius: var(--shape-corner-l);
  background: var(--card-bg, var(--surface));
  color: var(--on-surface);
}

.tools-catalog__header {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.tools-catalog__icon {
  display: inline-grid;
  place-items: center;
  flex: none;
  color: var(--primary);
  font-size: 1.75rem;
}

.tools-catalog__header h2 {
  margin: 0;
  font-size: 1.375rem;
  font-weight: 700;
  line-height: 1.3;
}

.tools-catalog__header p {
  margin: 0.3rem 0 0;
  font-size: 0.9rem;
  line-height: 1.5;
  color: var(--on-surface-variant);
}

.tool-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.85rem;
}

.tool-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 2rem;
  padding: 0 0.75rem;
  border: 1px solid var(--outline-variant);
  border-radius: var(--shape-corner-full);
  background: transparent;
  color: var(--on-surface-variant);
  font-size: 0.85rem;
  cursor: pointer;
  transition: background-color var(--m3e-duration-short) var(--m3e-easing-standard);
}

.tool-chip:hover,
.tool-chip:focus-visible {
  background: var(--surface-container-high, var(--surface-container));
}

.tool-chip--selected {
  border-color: transparent;
  background: var(--secondary-container);
  color: var(--on-secondary-container);
}

.tools-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.tools-search {
  display: flex;
  align-items: center;
  flex: 1 1 15rem;
  gap: 0.5rem;
  min-height: 2.5rem;
  padding: 0 0.75rem;
  border: 1px solid var(--outline-variant);
  border-radius: var(--shape-corner-full);
  background: var(--surface-container-low, var(--surface));
  color: var(--on-surface-variant);
}

.tools-search:focus-within {
  border-color: var(--primary);
}

.tools-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--on-surface);
  font: inherit;
  font-size: 0.9rem;
}

.tools-search input::placeholder {
  color: var(--on-surface-variant);
  opacity: 0.8;
}

.tools-search__clear {
  display: inline-grid;
  place-items: center;
  padding: 0.2rem;
  border: 0;
  border-radius: var(--shape-corner-full);
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.tools-count {
  margin-left: auto;
  font-size: 0.85rem;
  color: var(--on-surface-variant);
  white-space: nowrap;
}

.tool-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
  align-items: start;
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tool-grid > li {
  min-width: 0;
}

.tool-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  height: 100%;
  box-sizing: border-box;
  padding: 1.15rem;
  border: 1px solid var(--outline-variant);
  border-radius: var(--shape-corner-l);
  background: var(--surface-container-low, var(--card-bg, var(--surface)));
  transition: border-color var(--m3e-duration-short) var(--m3e-easing-standard);
}

.tool-card:hover {
  border-color: var(--primary);
}

.tool-card__top {
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
}

.tool-card__icon {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: var(--shape-corner-m);
  background: var(--primary-container);
  color: var(--on-primary-container);
  font-size: 1.3rem;
}

.tool-card__title {
  min-width: 0;
  flex: 1;
}

.tool-card__title h3 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 650;
  line-height: 1.35;
}

.tool-card__title p {
  margin: 0.2rem 0 0;
  font-size: 0.78rem;
  color: var(--on-surface-variant);
}

.tool-card__featured {
  color: var(--tertiary, var(--primary));
  font-size: 1rem;
}

.tool-card__summary {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.6;
  color: var(--on-surface-variant);
}

.tool-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tool-card__tags li {
  padding: 0.12rem 0.45rem;
  border: 1px solid var(--outline-variant);
  border-radius: var(--shape-corner-xs, 0.35rem);
  font-size: 0.72rem;
  color: var(--on-surface-variant);
}

.tool-card__footer {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: auto;
  padding-top: 0.25rem;
  font-size: 0.82rem;
}

.tool-card__phase {
  padding: 0.12rem 0.55rem;
  border-radius: var(--shape-corner-full);
  background: var(--secondary-container);
  color: var(--on-secondary-container);
  font-size: 0.74rem;
  font-weight: 500;
}

.tool-card__footer a {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  margin-left: auto;
  color: var(--primary);
  font-weight: 500;
  text-decoration: none;
}

.tool-card__footer a:hover {
  text-decoration: underline;
}

.tools-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  padding: 2rem 1rem;
  border: 1px dashed var(--outline-variant);
  border-radius: var(--shape-corner-m);
  color: var(--on-surface-variant);
  text-align: center;
}

.tools-empty :global(svg) {
  font-size: 2rem;
}

@media (max-width: 560px) {
  .tools-catalog {
    padding: 1rem;
  }

  .tool-grid {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tool-chip,
  .tool-card {
    transition: none;
  }
}
</style>
