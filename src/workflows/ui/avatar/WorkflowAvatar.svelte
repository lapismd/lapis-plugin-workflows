<script lang="ts">
  import type { WorkflowMember } from "../../member-model.js";
  import {
    workflowAvatarFallbackTone,
    workflowAvatarShape,
  } from "./avatar-model.js";
  import "./workflow-avatar.css";

  // No profile directory or agent runtime lookups.
  let {
    member,
    size = "medium",
    showPresence = false,
    decorative = false,
    contrast = "default",
    presence: presenceOverride,
    shape,
  }: {
    member: WorkflowMember;
    size?: "inline" | "xsmall" | "small" | "medium" | "large" | "xlarge";
    shape?: "circle" | "rounded";
    showPresence?: boolean;
    decorative?: boolean;
    contrast?: "default" | "strong";
    presence?: WorkflowMember["presence"] | "unknown";
  } = $props();
  const resolvedShape = $derived(shape ?? workflowAvatarShape(member));
  const presence = $derived(presenceOverride ?? member.presence ?? "offline");
  const fallbackTone = $derived(workflowAvatarFallbackTone(member.name));
</script>

<span
  class="workflow-avatar"
  data-ui-component="workflow-avatar"
  data-size={size}
  data-contrast={contrast === "strong" ? "strong" : undefined}
  data-shape={resolvedShape}
  aria-hidden={decorative ? "true" : undefined}
  aria-label={decorative ? undefined : `${member.name} avatar`}
  role={decorative ? undefined : "img"}
>
  <span
    class="workflow-avatar__image"
    data-ui-part="image"
    data-content="initials"
    data-fallback-tone={fallbackTone}
  >
    <span aria-hidden="true">{member.initials}</span>
  </span>
  {#if showPresence}
    <span
      class="workflow-avatar__presence"
      data-ui-part="presence"
      data-presence={presence}
      aria-hidden="true"
    ></span>
  {/if}
</span>
