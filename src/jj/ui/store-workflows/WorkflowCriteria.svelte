<script lang="ts">
  import * as Tabs from "@lapismd/design-core/shadcn/tabs";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import {
    FilterBuilder,
    type StructuredFilterState,
  } from "@lapismd/design-core/shadcn/filter-builder";
  import Play from "@lucide/svelte/icons/play";
  import {
    filterColumns,
    fromBuilderState,
    hasFormula,
    queryFields,
    toBuilderState,
    normalizeBuilderState,
    type MetadataFilters,
  } from "../../../workflows/metadata-filters";
  import { filtersToSql } from "../../../workflows/filters-sql";
  import { queryCapabilityReader } from "../../../workflows/query-capability";
  import type { CriteriaPreviewResult } from "../../../workflows/port";
  import WorkflowSqlEditor from "./WorkflowSqlEditor.svelte";

  /**
   * Selects notes with a structured filter or a read-only SQL query. Both stay
   * editable: switching to SQL starts from the SQL for the current filter, and
   * switching back keeps the filter, but only the active source is saved.
   */
  let {
    id,
    label,
    source,
    onsourcechange,
    filters = $bindable(),
    sql = $bindable(),
    disabled = false,
  }: {
    id: string;
    label: string;
    source: "filters" | "sql";
    /** The host form records which source is saved. */
    onsourcechange(source: "filters" | "sql"): void;
    filters: MetadataFilters | undefined;
    sql: string | undefined;
    disabled?: boolean;
  } = $props();

  const readCapability = queryCapabilityReader();
  const capability = $derived(readCapability());
  const fields = $derived(
    queryFields(
      capability.properties,
      filterColumns(filters),
      hasFormula(filters),
    ),
  );
  // The builder owns its draft; resync only when the definition changes it.
  let filterState = $state<StructuredFilterState>(toBuilderState(filters));
  $effect(() => {
    const incoming = JSON.stringify(filters ?? null);
    if (incoming !== JSON.stringify(fromBuilderState(filterState) ?? null))
      filterState = toBuilderState(filters);
  });

  function choose(next: string) {
    if (next === source) return;
    if (next === "sql" && !sql?.trim()) sql = filtersToSql(filters);
    onsourcechange(next as "filters" | "sql");
    result = undefined;
    error = "";
  }

  let result = $state<CriteriaPreviewResult | undefined>();
  let error = $state("");
  let running = $state(false);
  async function run() {
    running = true;
    error = "";
    result = undefined;
    try {
      result = await capability.preview!(
        source === "sql" ? { sql: sql ?? "" } : { filters },
      );
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      running = false;
    }
  }
</script>

<div class="workflow-criteria" role="group" aria-label={label}>
  <div class="workflow-criteria__header">
    <p class="workflow-query-filter__label">{label}</p>
    <Tabs.Root value={source} onValueChange={choose}>
      <Tabs.List aria-label={`${label} source`}>
        <Tabs.Trigger value="filters" {disabled}>Filters</Tabs.Trigger>
        <Tabs.Trigger value="sql" {disabled}>SQL</Tabs.Trigger>
      </Tabs.List>
    </Tabs.Root>
  </div>
  {#if source === "filters"}
    {#if hasFormula(filters)}
      <p class="workflow-query-notice" role="status">
        This filter has a formula, which workflows cannot evaluate. Replace it
        with a condition below or switch to SQL.
      </p>
    {/if}
    <FilterBuilder
      {fields}
      value={normalizeBuilderState(filterState, fields)}
      {disabled}
      aria-label={`${label} filters`}
      onValueChange={(next) => {
        filterState = next;
        filters = fromBuilderState(next);
      }}
    />
  {:else}
    <p class="workflow-criteria__hint">
      One read-only SELECT over <code>notes</code>,
      <code>note_properties</code>, <code>note_tags</code> and
      <code>note_links</code>. Return a <code>path</code> column.
    </p>
    <WorkflowSqlEditor id={`${id}-sql`} bind:value={sql} {disabled} label={`${label} SQL`} />
  {/if}
  {#if capability.preview}
    <div class="workflow-criteria__preview">
      <Button
        variant="outline"
        size="sm"
        disabled={disabled || running}
        onclick={run}><Play aria-hidden="true" />Run preview</Button
      >
      <div aria-live="polite">
        {#if error}
          <p class="workflow-criteria__error" role="alert">{error}</p>
        {:else if result}
          <p class="workflow-criteria__summary" role="status">
            {result.total}
            {result.total === 1 ? "note matches" : "notes match"}{result.sample
              ? " (sample data)"
              : ""}{result.truncated
              ? `, showing the first ${result.paths.length}`
              : ""}
          </p>
          {#if result.paths.length}
            <ul class="workflow-criteria__paths" aria-label="Matching notes">
              {#each result.paths as path (path)}<li>{path}</li>{/each}
            </ul>
          {/if}
        {/if}
      </div>
    </div>
  {/if}
</div>
