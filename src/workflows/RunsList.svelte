<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { Square, X } from "@lucide/svelte";
  import type { WorkflowsController } from "./controller.svelte";
  import { isTerminal } from "./model";
  import RunStatusBadge from "./RunStatusBadge.svelte";

  let { controller }: { controller: WorkflowsController } = $props();

  const stamp = (ms: number) => new Date(ms).toLocaleString();
  function duration(start: number, end?: number): string {
    if (end === undefined) return "";
    const s = Math.max(0, Math.round((end - start) / 100) / 10);
    return `${s}s`;
  }
</script>

<div class="runs">
  {#if controller.filter}
    <div class="filter" data-testid="run-filter">
      Runs of <strong>{controller.filter}</strong>
      <Button
        size="sm"
        variant="ghost"
        aria-label="Clear workflow filter"
        onclick={() => (controller.filter = null)}
      >
        <X aria-hidden="true" />
      </Button>
    </div>
  {/if}
  {#if controller.visibleRuns.length === 0}
    <p class="empty">No runs yet. Run a workflow to see its evidence here.</p>
  {:else}
    <ul aria-label="Runs">
      {#each controller.visibleRuns as run (run.id)}
        <li>
          <button
            type="button"
            class="row"
            data-testid="run-row"
            aria-current={controller.selectedRunId === run.id
              ? "true"
              : undefined}
            onclick={() => controller.openRun(run.id)}
          >
            <span class="name">{run.workflow}</span>
            <RunStatusBadge status={run.status} />
            <span class="when">
              {stamp(run.created_ms)}
              {duration(run.created_ms, run.finished_ms)}
            </span>
          </button>
          {#if !isTerminal(run.status)}
            <Button
              size="sm"
              variant="outline"
              aria-label={`Cancel run of ${run.workflow}`}
              onclick={() => controller.cancel(run.id)}
            >
              <Square aria-hidden="true" /> Cancel
            </Button>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .runs {
    display: grid;
    gap: 0.5rem;
    padding: 1rem;
    align-content: start;
    min-width: 0;
  }
  .filter {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.8125rem;
  }
  ul {
    display: grid;
    gap: 0.25rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .row {
    flex: 1;
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.125rem 0.75rem;
    padding: 0.5rem 0.625rem;
    border: 1px solid var(--ui-border, var(--border, transparent));
    border-radius: var(--radius, 0.375rem);
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .row:hover,
  .row[aria-current="true"] {
    background: color-mix(in srgb, currentColor 8%, transparent);
  }
  .name {
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .when {
    grid-column: 1 / -1;
    font-size: 0.75rem;
    opacity: 0.7;
  }
  .empty {
    margin: 2rem auto;
    max-width: 28rem;
    text-align: center;
    opacity: 0.75;
  }
  li :global(svg) {
    width: 0.875rem;
    height: 0.875rem;
  }
</style>
