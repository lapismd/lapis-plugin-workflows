<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import * as Dialog from "@lapismd/design-core/shadcn/dialog";
  import { onMount } from "svelte";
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
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Approve {summary.definition.name}</Dialog.Title>
      <Dialog.Description>
        Approving lets this workflow run the commands below on this device.
        Editing the file withdraws the approval.
      </Dialog.Description>
    </Dialog.Header>
    {#if error}<p role="alert">{error}</p>{/if}
    <pre class="source" aria-label="Workflow definition">{source}</pre>
    <Dialog.Footer>
      <Button variant="outline" onclick={onClose}>Cancel</Button>
      <Button disabled={busy || !source} onclick={approve}>Approve commands</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>

<style>
  .source {
    max-height: 18rem;
    overflow: auto;
    margin: 0;
    padding: 0.625rem;
    border: 1px solid var(--ui-border, var(--border, currentColor));
    border-radius: var(--radius, 0.375rem);
    font-family: var(--font-mono, ui-monospace, monospace);
    font-size: 0.75rem;
    white-space: pre-wrap;
  }
</style>
