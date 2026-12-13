<script lang="ts">
  import WorkflowAvatar from "./WorkflowAvatar.svelte";
  import type { WorkflowMember } from "../../member-model.js";

  // The vault has one local requester and no profile card.
  let {
    member,
    avatarSize = "medium",
    avatarShape,
    triggerLabel = member.name,
  }: {
    member: WorkflowMember;
    avatarSize?: "xsmall" | "small" | "medium";
    avatarShape?: "circle" | "rounded";
    trigger?: "avatar" | "mention";
    triggerLabel?: string;
  } = $props();
</script>

<span title={triggerLabel}
  ><WorkflowAvatar {member} size={avatarSize} shape={avatarShape} /></span
>
