<script lang="ts">
  // Adapted from jj-store's StoreWorkflows.svelte. Selection is local state
  // instead of routes, the single home is the vault, and the catalog comes
  // from the host's WorkflowsPort through PortWorkflowTransport.
  import { onDestroy, untrack } from "svelte";
  import "../jj/ui/store-work/community-work-layout.css";
  import "../jj/ui/store-work/community-work-tasks.css";
  import "../jj/ui/store-work/task-detail-layout.css";
  import "../jj/ui/store-workflows/workflow-history.css";
  import "../jj/ui/store-workflows/workflows.css";
  import WorkflowFeedback from "../jj/ui/store-workflows/WorkflowFeedback.svelte";
  import WorkflowHistory from "../jj/ui/store-workflows/WorkflowHistory.svelte";
  import WorkflowNavigation from "../jj/ui/store-workflows/WorkflowNavigation.svelte";
  import WorkflowOverview from "../jj/ui/store-workflows/WorkflowOverview.svelte";
  import WorkflowCatalogMore from "../jj/ui/store-workflows/WorkflowCatalogMore.svelte";
  import type { WorkflowEntryActions } from "../jj/ui/store-workflows/workflow-actions";
  import type { WorkflowHistoryEntry } from "../jj/ui/store-workflows/workflow-history.svelte";
  import { createWorkflows } from "../jj/controller/workflows.svelte";
  import type { WorkflowSelection } from "../jj/controller/workflows-route-codec";
  import { PortWorkflowTransport, VAULT_ID } from "./port-transport";
  import type { WorkflowsPort } from "./port";
  import ApprovalDialog from "./ApprovalDialog.svelte";

  let {
    port,
    onEdit,
  }: {
    port: WorkflowsPort;
    /** Opens a definition for editing; null starts a new one. */
    onEdit(path: string | null): void;
  } = $props();

  let selection = $state<WorkflowSelection>({ tab: "workflows" });
  let reviewing = $state<WorkflowHistoryEntry | null>(null);
  let error = $state("");

  const transport = untrack(
    () =>
      new PortWorkflowTransport(port, {
        started: (run) =>
          (selection = { tab: "history", home: VAULT_ID, run, scope: undefined }),
      }),
  );
  const work = createWorkflows(transport);
  const owners = [[VAULT_ID, work]] as const;

  const rows = $derived<WorkflowHistoryEntry[]>(
    (work.state.page?.workflows ?? []).map((workflow) => ({
      home: VAULT_ID,
      work,
      workflow,
    })),
  );
  const visible = $derived(
    rows.filter((entry) =>
      entry.workflow.definition.name
        .toLocaleLowerCase()
        .includes(selection.q?.trim().toLocaleLowerCase() ?? ""),
    ),
  );

  function navigate(fields: WorkflowSelection) {
    selection = { ...selection, ...fields };
  }
  async function attempt(action: () => Promise<unknown>) {
    error = "";
    try {
      await action();
      await work.refresh();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Workflow action failed";
    }
  }

  const actions: WorkflowEntryActions = {
    onOpen: (entry) => onEdit(entry?.workflow.id ?? null),
    onToggle: (entry) => void work.submit({
      type: "put",
      workflow: entry.workflow.id,
      expected: entry.workflow.version,
      definition: {
        ...entry.workflow.definition,
        enabled: !entry.workflow.definition.enabled,
      },
    }),
    onRemove: () => {},
    onRun: (entry) =>
      void attempt(async () => {
        const run = await transport.start(entry.workflow.id);
        selection = { tab: "history", home: VAULT_ID, run };
      }),
    onApprove: (entry) => (reviewing = entry),
    onRevoke: (entry) => void attempt(() => transport.revoke(entry.workflow.id)),
    onHistory: (entry) =>
      navigate({
        tab: "history",
        workflow: entry.workflow.id,
        home: undefined,
        run: undefined,
      }),
  };

  void work.refresh();
  // Runs and approvals change without the page asking, so keep the catalog fresh.
  const timer = setInterval(() => void work.refresh(), 2000);
  onDestroy(() => {
    clearInterval(timer);
    work.stop();
  });
</script>

<div class="workflows-page">
<section
  class="store-workflows community-projects"
  aria-label="Workflows"
  data-run-detail={selection.run ? "" : undefined}
>
  {#if !selection.run && selection.tab !== "history"}<WorkflowNavigation
      {selection}
      onChange={navigate}
    />{/if}
  {#if selection.tab === "history"}<WorkflowHistory
      entries={rows}
      {owners}
      {selection}
      catalogLoading={work.state.loading && !work.state.page}
      repositoryName={() => "This vault"}
      canWrite={() => true}
      workflowActions={actions}
      onWorkflow={(row) => onEdit(row.workflow.id)}
      onChange={navigate}
    />
  {:else}<WorkflowOverview
      entries={visible}
      loading={work.state.loading && !work.state.page}
      available={true}
      writable={true}
      pending={!!work.state.pending}
      repositoryName={() => "This vault"}
      canWrite={() => true}
      workflowActions={actions}
    />
    <WorkflowCatalogMore {owners} repositoryName={() => "This vault"} />{/if}
</section>
<footer class="workflows-footer" aria-label="Workflow notices">
  <WorkflowFeedback {owners} />
  {#if error}<p class="workflow-error" role="alert">{error}</p>{/if}
</footer>
</div>
{#if reviewing}<ApprovalDialog
    {port}
    summary={reviewing.workflow}
    onClose={() => (reviewing = null)}
    onApproved={() => {
      reviewing = null;
      void work.refresh();
    }}
  />{/if}

<style>
  .workflows-page {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    width: 100%;
    min-width: 0;
    min-height: 0;
    height: 100%;
  }
  .workflows-page > :global(.store-workflows) {
    flex: 1 1 0;
    min-height: 0;
    height: auto;
  }
  /* Notices live in the footer of the shell body, not above the content. */
  .workflows-footer {
    flex: none;
    border-top: 1px solid var(--ui-border, var(--border, currentColor));
  }
  .workflows-footer:not(:has(*)) {
    display: none;
  }
  .workflow-error {
    margin: 0;
    padding: 0.375rem 1rem;
    font-size: 0.8125rem;
    color: var(--ui-destructive-foreground, #b91c1c);
  }
</style>
