/**
 * Workflow model for the copied jj-store views. Field names follow jj-store's
 * generated API so the views stay unchanged; the plugin's transport serves them
 * from the Lapis `WorkflowsPort`.
 */
export type WorkflowRunStatus =
  | "pending"
  | "running"
  | "cancel_requested"
  | "completed"
  | "failed"
  | "cancelled"
  | "unknown"
  | "skipped";

/** Lapis triggers (LN-PLUG-152). */
export type WorkflowTrigger = {
  on: "manual" | "schedule" | "note" | "query" | "plugin";
};
export type WorkflowExecutor = { type: "command"; name: string };
export type WorkflowAction = {
  id: string;
  executor: WorkflowExecutor;
  inputs: Record<string, string>;
  timeout_seconds: number;
};
export type WorkflowDefinition = {
  name: string;
  description: string;
  enabled: boolean;
  /** The vault; kept so the copied views can group by source. */
  repository: string;
  trigger: WorkflowTrigger;
  labels: string[];
  actions: WorkflowAction[];
};
export type WorkflowVersion = {
  id: string;
  version: string;
  owner: string;
  created_at: number;
  definition: WorkflowDefinition;
  /** Lapis approval: the exact commands must be approved before they run. */
  approval?: { approved: boolean; fingerprint?: string };
  /** Present when the definition did not parse. */
  problem?: string;
  path?: string;
};
export type WorkflowAttempt = {
  id: string;
  owner: string | null;
  host: string | null;
  status: WorkflowRunStatus;
  sequence: number;
  started_at: number | null;
  updated_at: number;
  completed_at: number | null;
  result: string;
};
export type WorkflowRun = {
  id: string;
  workflow: string;
  version: string;
  event: string | null;
  source: {
    repository: string;
    operation?: string | null;
    commit?: string | null;
    bookmark: string | null;
    conversation?: null;
  };
  requester: string;
  created_at: number;
  attempts: WorkflowAttempt[];
};
export type WorkflowEvidenceData =
  | { type: "log"; step?: string | null; stream: string; text: string }
  | {
      type: "step";
      step: string;
      status: WorkflowRunStatus;
      output: Record<string, string>;
    };
export type WorkflowEvidence = {
  id: string;
  run: string;
  attempt: string;
  sequence: number;
  at: number;
  data: WorkflowEvidenceData;
};
export type WorkflowPage = {
  version: number;
  repository: string;
  epoch: string;
  position: number;
  root: string | null;
  workflows: WorkflowVersion[];
  runs: WorkflowRun[];
  evidence: WorkflowEvidence[];
  next: string | null;
  step_reports?: WorkflowEvidence[];
};
export type WorkflowCommand =
  | {
      type: "put";
      workflow: string;
      expected: string | null;
      definition: WorkflowDefinition;
    }
  | { type: "remove"; workflow: string; expected: string }
  | { type: "cancel"; run: string }
  | {
      type: "retry";
      run: string;
      expected: string;
      /** `failed` runs only the jobs that failed; default is all. */
      scope?: "all" | "failed";
    };
export type WorkflowRequest = {
  version: 1;
  request_id: string;
  command: WorkflowCommand;
};
export type WorkflowCommandOutcome = {
  status: "committed" | "not_known" | "rejected";
  message?: string;
};
export type WorkflowQuery = {
  workflow?: string;
  run?: string;
  at?: number | bigint;
  after?: string;
  limit?: number;
  attempt?: string;
  evidence_after?: number | bigint;
};
export interface WorkflowTransport {
  page(query: WorkflowQuery, signal?: AbortSignal): Promise<WorkflowPage>;
  apply(request: WorkflowRequest): Promise<WorkflowCommandOutcome>;
  status(id: string): Promise<WorkflowCommandOutcome>;
  events?(signal: AbortSignal, changed: () => void): Promise<void>;
}
