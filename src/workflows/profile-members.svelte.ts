import type { WorkflowMember } from "./member-model.js";

/** Members resolve to themselves: Lapis keeps no profile directory. */
export function useProfileMembers(members: () => WorkflowMember[]) {
  return {
    get values() {
      return members();
    },
  };
}
