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
  <Dialog.Content>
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
  .source {
    max-height: 18rem;
    overflow: auto;
    min-width: 0;
  }
  .source :global(.cm-editor) {
    min-height: 0;
  }
</style>
