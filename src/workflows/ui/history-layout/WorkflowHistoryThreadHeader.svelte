<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import WorkflowSidebarToggleIcon from "../WorkflowSidebarToggleIcon.svelte";
  import WorkflowAvatar from "../avatar/WorkflowAvatar.svelte";
  import type { WorkflowMember } from "../../member-model.js";
  import type { Snippet } from "svelte";
  let {
    listLabel,
    plural,
    expanded,
    threadTitle,
    threadMember,
    threadStatus,
    threadActions,
    threadAvatar,
    openSidebar,
    onToggle,
    actionsElement = $bindable(),
  }: {
    listLabel: string;
    plural: string;
    expanded: boolean;
    threadTitle?: string;
    threadMember?: WorkflowMember;
    threadStatus?: string;
    threadActions?: Snippet<[{ openSidebar: () => void }]>;
    threadAvatar?: Snippet;
    openSidebar: () => void;
    onToggle: () => void;
    actionsElement?: HTMLDivElement;
  } = $props();
</script>

<header class="lc-history-layout__thread-header">
  <div class="lc-history-layout__thread-identity">
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Toggle ${listLabel.toLowerCase()}`}
      title={`Toggle ${listLabel.toLowerCase()}`}
      aria-pressed={expanded}
      onclick={onToggle}
      ><WorkflowSidebarToggleIcon side="left" {expanded} /></Button
    >
    {#if threadAvatar}{@render threadAvatar()}{:else if threadMember}<WorkflowAvatar
        member={threadMember}
        size="small"
        shape="rounded"
        decorative
      />{/if}
    <div>
      <h1 title={threadTitle ?? plural}>
        {threadTitle ?? plural}
      </h1>
      {#if threadStatus}<p role="status">{threadStatus}</p>{/if}
    </div>
  </div>
  <div class="lc-history-layout__thread-actions" bind:this={actionsElement}>
    {#if threadActions}{@render threadActions({ openSidebar })}{/if}
  </div>
</header>
