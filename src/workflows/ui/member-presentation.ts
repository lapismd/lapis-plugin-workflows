import type { WorkflowMember } from "../member-model.js";

export function requesterMember(id: string): WorkflowMember {
  const local = id === "local" || id.endsWith(":local");
  return {
    id,
    name: local ? "You" : id,
    handle: id,
    initials: local ? "Y" : id.slice(0, 2).toUpperCase(),
  };
}
