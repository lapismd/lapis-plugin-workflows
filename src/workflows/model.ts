/** Run states from LN-PLUG-157 and LPW-REQ-004. */
export const RUN_STATUSES = [
  "pending",
  "running",
  "cancel_requested",
  "completed",
  "failed",
  "cancelled",
  "skipped",
] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

const TERMINAL: ReadonlySet<RunStatus> = new Set([
  "completed",
  "failed",
  "cancelled",
  "skipped",
]);

/** A run in a terminal state never changes again. */
export function isTerminal(status: RunStatus): boolean {
  return TERMINAL.has(status);
}

/** V1 trigger kinds from LN-PLUG-151. */
export const TRIGGER_KINDS = ["manual", "schedule", "note", "query"] as const;
export type TriggerKind = (typeof TRIGGER_KINDS)[number];

/** Whether the host admitted a native workflows port (LN-PLUG-161). */
export type WorkflowsAvailability =
  { available: true } | { available: false; reason: string };

export const UNAVAILABLE_ON_HOST: Extract<
  WorkflowsAvailability,
  { available: false }
> = {
  available: false,
  reason:
    "This host does not run workflows. Open this vault in Lapis Server or Desktop to run them.",
};
