<script lang="ts">
  import CommunityMemberAvatar from "../community-member-avatar/CommunityMemberAvatar.svelte";
  import type { CommunityMemberModel } from "../community-workspace/model.js";

  // Adapted from jj-store: the vault has one local requester and no profile card.
  let {
    member,
    avatarSize = "medium",
    avatarShape,
    triggerLabel = member.name,
  }: {
    member: CommunityMemberModel;
    avatarSize?: "xsmall" | "small" | "medium";
    avatarShape?: "circle" | "rounded";
    trigger?: "avatar" | "mention";
    triggerLabel?: string;
  } = $props();
</script>

<span title={triggerLabel}
  ><CommunityMemberAvatar {member} size={avatarSize} shape={avatarShape} /></span
>
