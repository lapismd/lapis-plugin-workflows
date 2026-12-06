<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { ArrowLeft, Check, CircleAlert, Loader, Square } from "@lucide/svelte";
  import type { WorkflowsController } from "./controller.svelte";
  import { isTerminal } from "./model";
  import RunStatusBadge from "./RunStatusBadge.svelte";

  let { controller }: { controller: WorkflowsController } = $props();
  const run = $derived(controller.selectedRun);
  const detail = $derived(controller.detail);

  let scroller = $state<HTMLElement>();
  let pinned = $state(true);
  const onScroll = () => {
    if (!scroller) return;
    pinned =
      scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 24;
  };
  $effect(() => {
    void detail?.lines.length;
    if (pinned && scroller) scroller.scrollTop = scroller.scrollHeight;
  });
</script>

{#if run}
  <section class="detail" aria-label={`Run of ${run.workflow}`}>
    <header>
      <Button
        size="sm"
        variant="ghost"
        aria-label="Back to runs"
        onclick={() => controller.closeRun()}
      >
        <ArrowLeft aria-hidden="true" />
      </Button>
      <h2>{run.workflow}</h2>
      <RunStatusBadge status={run.status} />
      {#if !isTerminal(run.status)}
        <Button
          size="sm"
          variant="outline"
          onclick={() => controller.cancel(run.id)}
        >
          <Square aria-hidden="true" /> Cancel
        </Button>
      {/if}
    </header>

    {#if detail?.notes.length}
      <ul class="notes" aria-label="Notes">
        {#each detail.notes as note}<li>{note}</li>{/each}
      </ul>
    {/if}

    {#if detail?.steps.length}
      <ol class="steps" aria-label="Steps">
        {#each detail.steps as step (step.id)}
          <li data-status={step.status}>
            {#if step.status === "running"}
              <Loader aria-hidden="true" />
            {:else if step.status === "completed"}
              <Check aria-hidden="true" />
            {:else}
              <CircleAlert aria-hidden="true" />
            {/if}
            <span>{step.id}</span>
            <span class="state">{step.status}</span>
            {#if step.output}<span class="output">{step.output}</span>{/if}
          </li>
        {/each}
      </ol>
    {/if}

    <!-- A scrollable log must be reachable by keyboard (axe scrollable-region-focusable). -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      class="console"
      bind:this={scroller}
      onscroll={onScroll}
      role="log"
      aria-label="Run output"
      tabindex="0"
      data-testid="run-console"
    >
      {#each detail?.lines ?? [] as line (line.id)}
        <div class="line" data-stream={line.stream}>
          <span class="text">{line.text}</span>
        </div>
      {:else}
        <p class="quiet">
          {detail?.finished ? "No output." : "Waiting for output…"}
        </p>
      {/each}
    </div>
  </section>
{/if}

<style>
  .detail {
    display: grid;
    grid-template-rows: auto auto auto minmax(0, 1fr);
    gap: 0.5rem;
    padding: 1rem;
    min-width: 0;
    min-height: 0;
    height: 100%;
    box-sizing: border-box;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  h2 {
    margin: 0;
    flex: 1;
    min-width: 0;
    font-size: 0.9375rem;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .notes {
    margin: 0;
    padding: 0.375rem 0.625rem;
    list-style: none;
    font-size: 0.8125rem;
    border-left: 2px solid var(--ui-border, currentColor);
  }
  .steps {
    display: grid;
    gap: 0.125rem;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 0.8125rem;
  }
  .steps li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .steps :global(svg) {
    width: 0.875rem;
    height: 0.875rem;
  }
  .state,
  .output {
    opacity: 0.65;
    font-size: 0.75rem;
  }
  [data-status="failed"] {
    color: var(--ui-destructive-foreground, #b91c1c);
  }
  .console {
    overflow: auto;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--ui-border, var(--border, currentColor));
    border-radius: var(--radius, 0.375rem);
    background: color-mix(in srgb, currentColor 4%, transparent);
    font-family: var(--font-mono, ui-monospace, monospace);
    font-size: 0.75rem;
    line-height: 1.5;
  }
  .line {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .line[data-stream="stderr"] {
    color: var(--ui-destructive-foreground, #b91c1c);
  }
  .quiet {
    margin: 0;
    opacity: 0.6;
  }
</style>
