/** The member fields the workflow views display; Lapis has no member directory. */
export interface WorkflowMember {
  id: string;
  name: string;
  handle: string;
  initials: string;
  avatarUrl?: string;
  presence?: "online" | "away" | "offline";
  kind?: "agent";
  acpAgentId?: string;
}
