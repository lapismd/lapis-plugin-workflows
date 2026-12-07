import type { WorkflowHistoryEntry } from "./workflow-history.svelte.js";

export interface WorkflowEntryActions {
  onOpen(entry: WorkflowHistoryEntry | null, duplicate?: boolean): void;
  onToggle(entry: WorkflowHistoryEntry): void;
  onRemove(entry: WorkflowHistoryEntry): void;
  onRun(entry: WorkflowHistoryEntry): void;
  /** Lapis: approve the exact commands, or withdraw that approval. */
  onApprove(entry: WorkflowHistoryEntry): void;
  onRevoke(entry: WorkflowHistoryEntry): void;
  /** Opens the history scoped to this workflow. */
  onHistory(entry: WorkflowHistoryEntry): void;
}
