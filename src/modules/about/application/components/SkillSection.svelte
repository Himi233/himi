<script lang="ts">
import Icon from "@/shared/ui/atoms/Icon.svelte";
import type { AboutSkillsData, SkillItemView } from "../use-cases/get-about-page";

interface Props {
  skills: AboutSkillsData;
}

let { skills }: Props = $props();
let selectedCategory = $state("");

const activeCategories = $derived(
  skills.categories.filter((category) => skills.items.some((item) => item.category === category.key)),
);
const filteredItems = $derived(
  selectedCategory === "" ? skills.items : skills.items.filter((item) => item.category === selectedCategory),
);

function selectCategory(key: string): void {
  selectedCategory = selectedCategory === key ? "" : key;
}

function initialOf(item: SkillItemView): string {
  return (item.name.charAt(0) || "?").toUpperCase();
}
</script>

<section class="skills-section" aria-labelledby="skills-title">
  <header class="skills-section__header">
    <div class="skills-section__title-row">
      <span class="skills-section__title-icon" aria-hidden="true">
        <Icon icon="material-symbols:workspaces-outline-rounded" />
      </span>
      <h2 id="skills-title" class="skills-section__title">{skills.title}</h2>
    </div>
    {#if skills.description}
      <p class="skills-section__subtitle">{skills.description}</p>
    {/if}
  </header>

  <div class="skills-section__tools">
    {#if activeCategories.length > 1}
      <div class="skills-section__filters m3-chips" role="group" aria-label={skills.categoriesLabel}>
        {#each activeCategories as category (category.key)}
          {@const selected = selectedCategory === category.key}
          <button
            type="button"
            class="m3-chip m3-chip--filter m3-state-layer"
            class:m3-chip--selected={selected}
            aria-pressed={selected}
            onclick={() => selectCategory(category.key)}
          >
            {#if selected}
              <span class="m3-chip__icon" aria-hidden="true"><Icon icon="material-symbols:check" /></span>
            {:else if category.icon}
              <span class="m3-chip__icon" aria-hidden="true"><Icon icon={category.icon} /></span>
            {/if}
            <span class="m3-chip__label">{category.label}</span>
          </button>
        {/each}
      </div>
    {/if}
    <span class="skills-section__count" aria-live="polite">
      {filteredItems.length} {skills.countLabel}
    </span>
  </div>

  {#if filteredItems.length === 0}
    <p class="skills-section__empty">{skills.emptyLabel}</p>
  {:else}
    <div class="skills-section__grid">
      {#each filteredItems as item (item.name)}
        <article class="skill-card" data-level={item.level}>
          <div class="skill-card__header">
            <span class="skill-card__icon" aria-hidden="true">
              {#if item.icon}
                <Icon icon={item.icon} />
              {:else}
                <span>{initialOf(item)}</span>
              {/if}
            </span>
            <h3>{item.name}</h3>
          </div>

          {#if item.description}
            <p class="skill-card__description">{item.description}</p>
          {/if}

          {#if item.levelValue !== undefined && item.levelLabel !== undefined}
            <div class="skill-card__footer">
              <div
                class="skill-card__meter"
                role="meter"
                aria-label={`${skills.levelLabel}: ${item.levelLabel}`}
                aria-valuemin="1"
                aria-valuemax="4"
                aria-valuenow={item.levelValue}
                aria-valuetext={item.levelLabel}
              >
                {#each [1, 2, 3, 4] as segment (segment)}
                  <span class:skill-card__segment--active={segment <= item.levelValue}></span>
                {/each}
              </div>
              <span class="skill-card__level" aria-hidden="true">{item.levelLabel}</span>
            </div>
          {/if}
        </article>
      {/each}
    </div>
  {/if}
</section>

<style>
.skills-section {
  box-sizing: border-box;
  width: 100%;
  padding: 1rem 0.75rem;
  overflow: hidden;
  border-radius: var(--shape-corner-l);
  background: var(--card-bg, var(--surface));
  color: var(--on-surface);
  font-size: 1rem;
  line-height: 1.5;
}

@media (min-width: 640px) {
  .skills-section {
    padding: 1.5rem 2rem;
  }
}

.skills-section__header {
  margin-bottom: 1.5rem;
}

.skills-section__title-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.skills-section__title-icon {
  display: inline-flex;
  flex-shrink: 0;
  color: var(--primary);
}

.skills-section__title-icon :global(svg) {
  width: 2rem;
  height: 2rem;
}

.skills-section__title {
  margin: 0;
  color: var(--on-surface);
  font: var(--m3e-type-headline-medium);
  font-weight: 700;
  line-height: 1.2;
}

.skills-section__subtitle {
  margin: 0.375rem 0 0;
  color: var(--on-surface-variant);
  font: var(--m3e-type-body-medium);
  line-height: 1.5;
}

.skills-section__tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--m3e-space-3);
  margin-bottom: var(--m3e-space-4);
}

.skills-section__filters {
  min-width: 0;
}

.skills-section__count {
  flex: none;
  color: var(--on-surface-variant);
  font: var(--m3e-type-body-small);
  font-variant-numeric: tabular-nums;
}

.skills-section__empty {
  margin: 0;
  padding: 2rem 1rem;
  color: var(--on-surface-variant);
  font: var(--m3e-type-body-medium);
  text-align: center;
}

.skills-section__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  gap: var(--m3e-space-4);
}

.m3-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--m3e-chip-gap, 0.5rem);
}

.skills-section__filters .m3-chip {
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  box-sizing: border-box;
  height: 2rem;
  gap: 0.5rem;
  padding: 0 1rem;
  border: 1px solid var(--outline);
  border-radius: var(--shape-corner-s);
  background: transparent;
  color: var(--on-surface);
  font: var(--m3e-type-label-large);
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  --m3e-state-color: var(--on-surface);
}

.skills-section__filters .m3-chip--selected {
  border-color: transparent;
  background: var(--secondary-container);
  color: var(--on-secondary-container);
  --m3e-state-color: var(--on-secondary-container);
}

.skills-section__filters .m3-chip__icon {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
}

.skills-section__filters .m3-chip__icon :global(svg) {
  width: 18px;
  height: 18px;
}

.skill-card {
  display: flex;
  flex-direction: column;
  gap: var(--m3e-space-3);
  min-width: 0;
  padding: var(--m3e-space-4);
  border: 1px solid var(--outline-variant);
  border-radius: var(--shape-corner-l);
  background: var(--card-bg, var(--surface));
}

.skill-card__header {
  display: flex;
  align-items: center;
  gap: var(--m3e-space-3);
  min-width: 0;
}

.skill-card__icon {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: var(--shape-corner-m);
  background: var(--secondary-container);
  color: var(--on-secondary-container);
  font: var(--m3e-type-title-medium);
}

.skill-card__icon :global(svg) {
  width: 1.5rem;
  height: 1.5rem;
}

.skill-card h3 {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--on-surface);
  font: var(--m3e-type-title-large);
  font-weight: 600;
}

.skill-card__description {
  margin: 0;
  color: var(--on-surface-variant);
  font: var(--m3e-type-body-medium);
  line-height: 1.5;
}

.skill-card__footer {
  display: flex;
  align-items: center;
  gap: var(--m3e-space-3);
  margin-top: auto;
}

.skill-card__meter {
  display: grid;
  flex: 1 0 30%;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--m3e-space-1);
}

.skill-card__meter > span {
  height: 0.375rem;
  border-radius: var(--shape-corner-full);
  background: var(--surface-container-highest);
}

.skill-card__meter > .skill-card__segment--active {
  background: var(--primary);
}

.skill-card__level {
  min-width: 5.5rem;
  overflow-wrap: anywhere;
  color: var(--on-surface-variant);
  font: var(--m3e-type-label-medium);
  text-align: end;
}
</style>
