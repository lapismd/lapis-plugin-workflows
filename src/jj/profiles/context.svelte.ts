import type { CommunityMemberModel } from "../community/workspace-model.js";

/** Members resolve to themselves: Lapis keeps no profile directory. */
export function useProfileMembers(members: () => CommunityMemberModel[]) {
  return {
    get values() {
      return members();
    },
  };
}
