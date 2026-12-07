export const workflowStates = [
  "pending",
  "running",
  "cancel_requested",
  "completed",
  "failed",
  "cancelled",
  "skipped",
  "unknown",
] as const;
export type WorkflowSelection = {
  tab?: "workflows" | "history";
  q?: string;
  state?: (typeof workflowStates)[number];
  trigger?: "manual" | "event";
  author?: string;
  bookmark?: string;
  scope?: string;
  source?: string;
  workflow?: string;
  home?: string;
  run?: string;
  at?: string;
  attempt?: string;
};
