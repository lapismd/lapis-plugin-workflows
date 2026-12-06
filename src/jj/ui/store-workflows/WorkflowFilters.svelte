<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import ListFilter from "@lucide/svelte/icons/list-filter";
  import Zap from "@lucide/svelte/icons/zap";
  import X from "@lucide/svelte/icons/x";
  import StoreRepositoryPicker from "../store-application/StoreRepositoryPicker.svelte";
  import WorkflowRunStatus from "./WorkflowRunStatus.svelte";
  import {
    workflowStates,
    type WorkflowSelection,
  } from "../../controller/workflows-route-codec.js";
  let {
    selection,
    onChange,
  }: {
    selection: WorkflowSelection;
    onChange(fields: WorkflowSelection): void;
  } = $props();
  const filtered = $derived(
    !!(selection.trigger || selection.state),
  );
</script>

<div class="workflow-history-filters" aria-label="History filters">
  <StoreRepositoryPicker
    label="Run trigger filter"
    repositories={[
      { id: "manual", name: "Manual", description: "Runs started by hand" },
      {
        id: "event",
        name: "Automatic",
        description: "Runs started by a schedule, note change or query",
      },
    ]}
    value={selection.trigger ?? ""}
    controlled
    allowEmpty
    variant="ghost"
    emptyLabel="Trigger"
    searchLabel="Find a trigger"
    groupLabel="Triggers"
    unavailableLabel="Selected trigger"
    onChange={(trigger) =>
      onChange({
        trigger: (trigger as WorkflowSelection["trigger"]) || undefined,
      })}
  >
    {#snippet triggerIcon()}<Zap aria-hidden="true" />{/snippet}
    {#snippet itemIcon()}<Zap aria-hidden="true" />{/snippet}
  </StoreRepositoryPicker>
  <StoreRepositoryPicker
    label="Run status filter"
    repositories={workflowStates.map((id) => ({
      id,
      name: id.replaceAll("_", " "),
      description: "Run status",
    }))}
    value={selection.state ?? ""}
    controlled
    allowEmpty
    variant="ghost"
    emptyLabel="Status"
    searchLabel="Find a status"
    groupLabel="Statuses"
    unavailableLabel="Selected status"
    keepItemIcon
    onChange={(state) =>
      onChange({ state: (state as WorkflowSelection["state"]) || undefined })}
  >
    {#snippet triggerIcon()}{#if selection.state}<WorkflowRunStatus
          status={selection.state}
        />{:else}<ListFilter aria-hidden="true" />{/if}{/snippet}
    {#snippet itemIcon(id)}<WorkflowRunStatus status={id} />{/snippet}
  </StoreRepositoryPicker>
  {#if filtered}<Button
      variant="ghost"
      size="icon-sm"
      aria-label="Clear history filters"
      title="Clear history filters"
      onclick={() =>
        onChange({
          trigger: undefined,
          state: undefined,
        })}><X aria-hidden="true" /></Button
    >{/if}
</div>
