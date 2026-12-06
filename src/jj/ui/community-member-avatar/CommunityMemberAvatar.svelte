<script lang="ts">
  import type { CommunityMemberModel } from "../community-workspace/model.js";
  import {
    communityMemberAvatarFallbackTone,
    communityMemberAvatarShape,
  } from "./model.js";
  import "./community-member-avatar.css";

  // Adapted from jj-store: no profile directory or agent runtime lookups.
  let {
    member,
    size = "medium",
    showPresence = false,
    decorative = false,
    contrast = "default",
    presence: presenceOverride,
    shape,
  }: {
    member: CommunityMemberModel;
    size?: "inline" | "xsmall" | "small" | "medium" | "large" | "xlarge";
    shape?: "circle" | "rounded";
    showPresence?: boolean;
    decorative?: boolean;
    contrast?: "default" | "strong";
    presence?: CommunityMemberModel["presence"] | "unknown";
  } = $props();
  const resolvedShape = $derived(shape ?? communityMemberAvatarShape(member));
  const presence = $derived(presenceOverride ?? member.presence ?? "offline");
  const fallbackTone = $derived(communityMemberAvatarFallbackTone(member.name));
</script>

<span
  class="community-member-avatar"
  data-ui-component="community-member-avatar"
  data-size={size}
  data-contrast={contrast === "strong" ? "strong" : undefined}
  data-shape={resolvedShape}
  aria-hidden={decorative ? "true" : undefined}
  aria-label={decorative ? undefined : `${member.name} avatar`}
  role={decorative ? undefined : "img"}
>
  <span
    class="community-member-avatar__image"
    data-ui-part="image"
    data-content="initials"
    data-fallback-tone={fallbackTone}
  >
    <span aria-hidden="true">{member.initials}</span>
  </span>
  {#if showPresence}
    <span
      class="community-member-avatar__presence"
      data-ui-part="presence"
      data-presence={presence}
      aria-hidden="true"
    ></span>
  {/if}
</span>
