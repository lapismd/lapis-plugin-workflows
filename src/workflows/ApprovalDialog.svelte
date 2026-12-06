<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import * as Dialog from "@lapismd/design-core/shadcn/dialog";
  import { onMount } from "svelte";
  import WorkflowYaml from "../jj/ui/store-workflows/WorkflowYaml.svelte";
  import type { WorkflowVersion } from "../jj/controller/workflow-types";
  import type { WorkflowsPort } from "./port";

  let {
    port,
    summary,
    onClose,
    onApproved,
  }: {
    port: WorkflowsPort;
    summary: WorkflowVersion;
    onClose(): void;
    onApproved(): void;
  } = $props();

  let source = $state("");
  let error = $state("");
  let busy = $state(false);

  onMount(async () => {
    try {
      source = await port.readSource(summary.path ?? summary.id);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Could not read the workflow";
    }
  });

  async function approve() {
    const fingerprint = summary.approval?.fingerprint;
    if (!fingerprint) return;
    busy = true;
    try {
      await port.approve(summary.definition.name, fingerprint);
      onApproved();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Approval failed";
      busy = false;
    }
  }
</script>

<Dialog.Root open onOpenChange={(open) => !open && onClose()}>
  <Dialog.Content class="approval-dialog">
    <Dialog.Header>
      <Dialog.Title>Approve {summary.definition.name}</Dialog.Title>
      <Dialog.Description>
        Approving lets this workflow run the commands below on this device.
        Editing the file withdraws the approval.
      </Dialog.Description>
    </Dialog.Header>
    {#if error}<p role="alert">{error}</p>{/if}
    <div class="source" aria-label="Workflow definition">
      <WorkflowYaml bind:value={source} disabled minHeight="8rem" />
    </div>
    <Dialog.Footer>
      <Button variant="outline" onclick={onClose}>Cancel</Button>
      <Button disabled={busy || !source} onclick={approve}>Approve commands</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<style>
  /* Keep the whole dialog inside the viewport: the source scrolls, the
     header and footer stay in view. */
  :global(.approval-dialog) {
    display: flex;
    flex-direction: column;
    max-height: calc(100dvh - 2rem);
    min-height: 0;
  }
  .source {
    flex: 1 1 auto;
    min-height: 6rem;
    min-width: 0;
    overflow: auto;
    --file-line-width: 100%;
    --file-margins-x: 0.5rem;
    --mira-code-editor-focus-ring: transparent;
  }
  .source :global(.cm-editor) {
    min-height: 0;
  }
  .source :global(.cm-editor .cm-scroller) {
    padding-block: 0.5rem;
  }
  .source :global(.cm-editor .cm-scroller .cm-content) {
    padding-inline-start: 0.25rem;
  }
  .source :global(.cm-gutters) {
    margin-inline-end: 0;
  }
  /* The frame keeps its resting border: no ring or colour change on focus. */
  .source :global(.mira-code-editor[data-surface="framed"]:focus-within) {
    border-color: var(--mira-code-editor-border, var(--ui-form-border));
    box-shadow: none;
  }
  .source :global(:is(.cm-editor, .cm-content, .cm-scroller):focus-within) {
    outline: none;
  }
</style>
