/**
 * The workflows port (LN-PLUG-161). Shapes mirror the lapis-server protocol
 * (`WorkflowValue` and friends) so a native adapter is a thin pass-through.
 * Hosts replace `MemoryWorkflows` with that adapter once wiring exists.
 */
import type { PluginTriggerDeclaration } from "@lapis-notes/api/native-workflows";
import type { MetadataFilters } from "./metadata-filters";
import type { RunStatus } from "./model";

export type WorkflowSummary = {
  name: string;
  path: string;
  enabled: boolean;
  fingerprint?: string;
  approved: boolean;
  triggers: string[];
  actions: number;
  problem?: string;
};

export type WorkflowRun = {
  id: string;
  workflow: string;
  status: RunStatus;
  trigger: string;
  created_ms: number;
  finished_ms?: number;
};

export type StepStatus = "running" | "completed" | "failed" | "cancelled";

export type WorkflowEvidenceData =
  | { kind: "log"; step?: string; stream: "stdout" | "stderr"; text: string }
  | { kind: "step"; step: string; status: StepStatus; output?: string }
  | { kind: "note"; text: string };

export type WorkflowEvidence = {
  sequence: number;
  at_ms: number;
  data: WorkflowEvidenceData;
};

export type WorkflowEvidencePage = {
  run_id: string;
  evidence: WorkflowEvidence[];
  next_cursor: number;
  finished: boolean;
};

/** A metadata filter or a read-only SQL query to try against the vault index. */
export type CriteriaPreviewQuery = { filters?: MetadataFilters; sql?: string };

export type CriteriaPreviewResult = {
  /** Matching note paths, at most `limit`. */
  paths: string[];
  total: number;
  /** True when more notes matched than `paths` holds. */
  truncated?: boolean;
  /** True when a host without the metadata service answered with sample data. */
  sample?: boolean;
};

export interface WorkflowsPort {
  list(): Promise<WorkflowSummary[]>;
  runs(workflow?: string): Promise<WorkflowRun[]>;
  /**
   * Starts a manual run and returns its id. `steps` limits it to those action
   * ids, as when re-running only the failed jobs of an earlier run.
   */
  run(workflow: string, options?: { steps?: string[] }): Promise<string>;
  cancel(runId: string): Promise<void>;
  /** Evidence after `after` (exclusive); resume with `next_cursor`. */
  evidence(
    runId: string,
    after: number,
    limit?: number,
  ): Promise<WorkflowEvidencePage>;
  /** Approves exactly the listed fingerprint; a changed file is rejected. */
  approve(workflow: string, fingerprint: string): Promise<void>;
  revoke(workflow: string): Promise<void>;
  /** Definition source, read through the vault. */
  readSource(path: string): Promise<string>;
  writeSource(path: string, text: string): Promise<void>;
  /**
   * Tries a filter or SQL query against the metadata index without saving it.
   * Optional: a port that cannot preview leaves the editor's Run preview off.
   * Rejects with an `invalid` error that explains a rejected query.
   */
  preview?(
    query: CriteriaPreviewQuery,
    limit?: number,
  ): Promise<CriteriaPreviewResult>;
  /**
   * The plugin triggers the host registered with the engine (LN-PLUG-183).
   * Optional: a port that cannot list them leaves the editor unable to tell an
   * unknown trigger from a known one, so it raises no problem.
   */
  pluginTriggers?(): Promise<PluginTriggerDeclaration[]>;
}

/** A port failure the UI can show without parsing text. */
export class WorkflowsError extends Error {
  constructor(
    readonly code:
      "not_found" | "conflict" | "busy" | "invalid" | "unsupported",
    message: string,
  ) {
    super(message);
    this.name = "WorkflowsError";
  }
}
