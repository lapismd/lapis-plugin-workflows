<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { Pencil, Play, Plus, ShieldCheck, ShieldOff } from "@lucide/svelte";
  import type { WorkflowsController } from "./controller.svelte";

  let { controller }: { controller: WorkflowsController } = $props();
</script>

<div class="list">
  <header class="bar">
    <p class="hint">Definitions in <code>.lapis/workflows</code></p>
    <Button size="sm" variant="outline" onclick={() => controller.create()}>
      <Plus aria-hidden="true" /> New workflow
    </Button>
  </header>

  {#if controller.loading}
    <p class="empty" role="status">Loading workflows…</p>
  {:else if controller.workflows.length === 0}
    <p class="empty">
      No workflows yet. Create one or add a YAML file to
      <code>.lapis/workflows</code>.
    </p>
  {:else}
    <ul aria-label="Workflows">
      {#each controller.workflows as item (item.path)}
        <li class="card" data-testid="workflow-card" data-name={item.name}>
          <div class="head">
            <h2>{item.name}</h2>
            {#if item.problem}
              <span class="badge bad">Invalid</span>
            {:else if !item.enabled}
              <span class="badge">Disabled</span>
            {:else if item.approved}
              <span class="badge ok">Approved</span>
            {:else}
              <span class="badge warn">Needs approval</span>
            {/if}
          </div>
          {#if item.problem}
            <p class="problem" role="alert">{item.problem}</p>
          {:else}
            <p class="meta">
              {item.triggers.join(", ")} · {item.actions}
              {item.actions === 1 ? "action" : "actions"}
            </p>
          {/if}
          <p class="path">{item.path}</p>
          <div class="actions">
            {#if !item.problem}
              <Button
                size="sm"
                onclick={() => controller.run(item.name)}
                aria-label={`Run ${item.name}`}
              >
                <Play aria-hidden="true" /> Run
              </Button>
              {#if item.approved}
                <Button
                  size="sm"
                  variant="outline"
                  onclick={() => controller.revoke(item)}
                  aria-label={`Revoke approval for ${item.name}`}
                >
                  <ShieldOff aria-hidden="true" /> Revoke
                </Button>
              {:else}
                <Button
                  size="sm"
                  variant="outline"
                  onclick={() => controller.approve(item)}
                  aria-label={`Approve ${item.name}`}
                >
                  <ShieldCheck aria-hidden="true" /> Approve
                </Button>
              {/if}
              <Button
                size="sm"
                variant="ghost"
                onclick={() => controller.showRunsOf(item.name)}
              >
                History
              </Button>
            {/if}
            <Button
              size="sm"
              variant="ghost"
              onclick={() => controller.edit(item)}
              aria-label={`Edit ${item.name}`}
            >
              <Pencil aria-hidden="true" /> Edit
            </Button>
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .list {
    display: grid;
    gap: 0.75rem;
    padding: 1rem;
    max-width: 52rem;
    width: 100%;
    margin-inline: auto;
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .hint,
  .meta,
  .path {
    margin: 0;
    font-size: 0.75rem;
    opacity: 0.7;
  }
  ul {
    display: grid;
    gap: 0.5rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .card {
    display: grid;
    gap: 0.25rem;
    padding: 0.75rem;
    border: 1px solid var(--ui-border, var(--border, currentColor));
    border-radius: var(--radius, 0.5rem);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  h2 {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 600;
  }
  .badge {
    padding: 0.0625rem 0.5rem;
    border: 1px solid currentColor;
    border-radius: 999px;
    font-size: 0.6875rem;
    opacity: 0.8;
  }
  .badge.ok {
    color: var(--ui-success-foreground, #15803d);
  }
  .badge.warn {
    color: var(--ui-warning-foreground, #a16207);
  }
  .badge.bad {
    color: var(--ui-destructive-foreground, #b91c1c);
  }
  .problem {
    margin: 0;
    font-size: 0.8125rem;
    color: var(--ui-destructive-foreground, #b91c1c);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
    margin-top: 0.375rem;
  }
  .actions :global(svg) {
    width: 0.875rem;
    height: 0.875rem;
  }
  .empty {
    margin: 2rem auto;
    max-width: 28rem;
    text-align: center;
    opacity: 0.75;
  }
  code {
    font-family: var(--font-mono, ui-monospace, monospace);
    font-size: 0.8em;
  }
</style>
