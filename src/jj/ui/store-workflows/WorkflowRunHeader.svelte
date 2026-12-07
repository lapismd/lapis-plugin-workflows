<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import * as Tooltip from "@lapismd/design-core/shadcn/tooltip";
  import * as Menu from "@lapismd/design-core/shadcn/dropdown-menu";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import Refresh from "@lucide/svelte/icons/refresh-cw";
  import Pin from "@lucide/svelte/icons/pin";
  import PinOff from "@lucide/svelte/icons/pin-off";
  import Ban from "@lucide/svelte/icons/ban";
  import Retry from "@lucide/svelte/icons/rotate-ccw";
  import CommunityRelativeTime from "../community-relative-time/CommunityRelativeTime.svelte";
  let {
    name,
    id,
    created,
    pinned,
    loading,
    action,
    canRerunFailed = false,
    disabled,
    onClose,
    onRefresh,
    onPin,
    onCommand,
  }: {
    name: string;
    id: string;
    created: number;
    pinned: boolean;
    loading: boolean;
    action?: "cancel" | "retry";
    /** The run has failed jobs that can be re-run on their own. */
    canRerunFailed?: boolean;
    disabled: boolean;
    onClose(): void;
    onRefresh(): void;
    onPin(): void;
    onCommand(scope?: "all" | "failed"): void;
  } = $props();
  let rerunOpen = $state(false);
</script>

<header class="community-projects__task-detail-header">
  <Button
    variant="ghost"
    size="icon-sm"
    class="community-projects__detail-back"
    aria-label="Back to history"
    onclick={onClose}><ArrowLeft aria-hidden="true" /></Button
  >
  <div>
    <h2>{name} <span title={id}>#{id.slice(0, 8)}</span></h2>
    <p>Run created <CommunityRelativeTime timestamp={created / 1000} /></p>
  </div>
  <div class="workflow-run-actions" aria-label="Run actions">
    <Tooltip.Provider>
      <Tooltip.Root
        ><Tooltip.Trigger
          >{#snippet child({ props })}<Button
              {...props}
              variant="ghost"
              size="icon-sm"
              aria-label="Refresh run"
              disabled={loading}
              onclick={onRefresh}><Refresh aria-hidden="true" /></Button
            >{/snippet}</Tooltip.Trigger
        ><Tooltip.Content role="tooltip">Refresh run</Tooltip.Content
        ></Tooltip.Root
      >
      <Tooltip.Root
        ><Tooltip.Trigger
          >{#snippet child({ props })}<Button
              {...props}
              variant="ghost"
              size="icon-sm"
              aria-label={pinned ? "Follow latest" : "Pin this history"}
              aria-pressed={pinned}
              onclick={onPin}
              >{#if pinned}<PinOff aria-hidden="true" />{:else}<Pin
                  aria-hidden="true"
                />{/if}</Button
            >{/snippet}</Tooltip.Trigger
        ><Tooltip.Content role="tooltip"
          >{pinned ? "Follow latest" : "Pin this history"}</Tooltip.Content
        ></Tooltip.Root
      >
      {#if action === "retry"}<div
          class="workflow-run-split"
          role="group"
          aria-label="Re-run"
        >
          <Button
            variant="outline"
            size="sm"
            {disabled}
            onclick={() => onCommand("all")}
            ><Retry aria-hidden="true" />Re-run all jobs</Button
          >
          <Menu.Root bind:open={rerunOpen}>
            <Menu.Trigger
              >{#snippet child({ props })}<Button
                  {...props}
                  variant="outline"
                  size="icon-sm"
                  aria-label="More re-run options"
                  {disabled}><ChevronDown aria-hidden="true" /></Button
                >{/snippet}</Menu.Trigger
            >
            <Menu.Content align="end">
              <Menu.Item
                onclick={() => {
                  rerunOpen = false;
                  onCommand("all");
                }}>Re-run all jobs</Menu.Item
              >
              <Menu.Item
                disabled={!canRerunFailed}
                onclick={() => {
                  rerunOpen = false;
                  onCommand("failed");
                }}>Re-run failed jobs</Menu.Item
              >
            </Menu.Content>
          </Menu.Root>
        </div>{:else if action}<Tooltip.Root
          ><Tooltip.Trigger
            >{#snippet child({ props })}<Button
                {...props}
                variant="ghost"
                size="icon-sm"
                aria-label="Cancel run"
                {disabled}
                onclick={() => onCommand()}><Ban aria-hidden="true" /></Button
              >{/snippet}</Tooltip.Trigger
          ><Tooltip.Content role="tooltip">Cancel run</Tooltip.Content
          ></Tooltip.Root
        >{/if}
    </Tooltip.Provider>
  </div>
</header>

<style>
  .workflow-run-split {
    display: inline-flex;
  }
  .workflow-run-split > :global(:first-child) {
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }
  .workflow-run-split > :global(:last-child) {
    border-start-start-radius: 0;
    border-end-start-radius: 0;
    margin-inline-start: -1px;
  }
</style>
