import type { CommunityMemberModel } from "../../community/workspace-model.js";

export function workMember(id: string): CommunityMemberModel {
  const local = id === "local" || id.endsWith(":local");
  return {
    id,
    name: local ? "You" : id,
    handle: id,
    initials: local ? "Y" : id.slice(0, 2).toUpperCase(),
  };
}
