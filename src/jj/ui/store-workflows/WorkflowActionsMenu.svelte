<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import * as Menu from "@lapismd/design-core/shadcn/dropdown-menu";
  import More from "@lucide/svelte/icons/ellipsis";
  import Pencil from "@lucide/svelte/icons/pencil";
  import Play from "@lucide/svelte/icons/play";
  import ShieldCheck from "@lucide/svelte/icons/layers";
  import History from "@lucide/svelte/icons/history";
  import Power from "@lucide/svelte/icons/power";
  import type { WorkflowVersion } from "../../controller/workflow-types.js";
  let {
    workflow,
    busy = false,
    writable = true,
    onOpen,
    onToggle,
    onApprove,
    onRevoke,
    onHistory,
    onRun,
  }: {
    workflow: WorkflowVersion;
    busy?: boolean;
    writable?: boolean;
    onOpen(): void;
    onToggle(): void;
    onApprove(): void;
    onRevoke(): void;
    onHistory(): void;
    onRun(): void;
  } = $props();
  let open = $state(false);
  function select(action: () => void) {
    open = false;
    action();
  }
</script>

<Menu.Root bind:open>
  <Menu.Trigger
    >{#snippet child({ props })}<Button
        {...props}
        variant="ghost"
        size="icon-sm"
        aria-label={`Actions for ${workflow.definition.name}`}
        ><More aria-hidden="true" /></Button
      >{/snippet}</Menu.Trigger
  >
  <Menu.Content align="end" class="workflow-actions-menu">
    <Menu.Group>
      <Menu.Item onclick={() => select(onOpen)}
        ><Pencil aria-hidden="true" />Edit workflow</Menu.Item
      >
      <Menu.Item disabled={!writable || busy} onclick={() => select(onRun)}
        ><Play aria-hidden="true" />Run workflow</Menu.Item
      >
      {#if workflow.approval?.approved}<Menu.Item
          disabled={!writable || busy}
          onclick={() => select(onRevoke)}
          ><ShieldCheck aria-hidden="true" />Revoke approval</Menu.Item
        >{:else if !workflow.problem}<Menu.Item
          disabled={!writable || busy}
          onclick={() => select(onApprove)}
          ><ShieldCheck aria-hidden="true" />Review and approve</Menu.Item
        >{/if}
      <Menu.Item onclick={() => select(onHistory)}
        ><History aria-hidden="true" />View history</Menu.Item
      >
      <Menu.Item disabled={!writable || busy} onclick={() => select(onToggle)}
        ><Power aria-hidden="true" />{workflow.definition.enabled
          ? "Disable workflow"
          : "Enable workflow"}</Menu.Item
      >
    </Menu.Group>
  </Menu.Content>
</Menu.Root>

<style>
  :global(.workflow-actions-menu[data-slot="dropdown-menu-content"]) {
    min-width: min(15rem, calc(100vw - 2rem));
    max-width: calc(100vw - 2rem);
  }
  :global(.workflow-actions-menu [data-slot="dropdown-menu-item"]) {
    white-space: nowrap;
  }
</style>
