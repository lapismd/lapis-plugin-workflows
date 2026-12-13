import type { WorkflowMember } from "../../member-model.js";

export type WorkflowAvatarShape = "circle" | "rounded";

export function workflowAvatarShape(
  member: Pick<WorkflowMember, "kind">,
): WorkflowAvatarShape {
  return member.kind === "agent" ? "rounded" : "circle";
}

export const workflowAvatarFallbackTones = [
  "blue",
  "emerald",
  "amber",
  "rose",
  "cyan",
  "violet",
  "orange",
] as const;

export type WorkflowAvatarFallbackTone =
  (typeof workflowAvatarFallbackTones)[number];

/**
 * Select the same deterministic fallback tone as Buzz's shared UserAvatar.
 * Keep the display name as the seed so renamed profiles receive the same
 * presentation in both clients.
 */
export function workflowAvatarFallbackTone(
  displayName: string,
): WorkflowAvatarFallbackTone {
  const hash = Array.from(displayName.trim().toLowerCase()).reduce(
    (value, character) => (value * 31 + (character.codePointAt(0) ?? 0)) >>> 0,
    0,
  );

  return workflowAvatarFallbackTones[
    hash % workflowAvatarFallbackTones.length
  ]!;
}
