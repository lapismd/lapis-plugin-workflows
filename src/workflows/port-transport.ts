/**
 * Serves the jj-store workflow page model from the Lapis `WorkflowsPort`, so the
 * copied jj-store views run unchanged over any port implementation.
 */
import { ApiError } from "../jj/api/client";
import type {
  WorkflowAttempt,
  WorkflowCommandOutcome,
  WorkflowEvidence as JjEvidence,
  WorkflowPage,
  WorkflowQuery,
  WorkflowRequest,
  WorkflowRun as JjRun,
  WorkflowRunStatus,
  WorkflowTransport,
  WorkflowVersion,
} from "../jj/controller/workflow-types";
import type { RunStatus } from "./model";
import type {
  WorkflowEvidence,
  WorkflowRun,
  WorkflowsPort,
  WorkflowSummary,
} from "./port";

export const VAULT_ID = "vault";
const LOCAL = "local";
const DEFAULT_LIMIT = 256;

/** FNV-1a over a string; a cheap change marker for the catalog position. */
function digest(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  return hash;
}

function status(value: RunStatus): WorkflowRunStatus {
  return value;
}

function triggerOf(summary: WorkflowSummary) {
  const first = summary.triggers[0];
  return first === "schedule" ||
    first === "note" ||
    first === "query" ||
    first === "plugin"
    ? first
    : first?.startsWith("plugin:")
      ? "plugin"
      : "manual";
}

export type PortTransportOptions = {
  /** Called when a command starts a run, so the page can open it. */
  started?: (runId: string) => void;
};

export class PortWorkflowTransport implements WorkflowTransport {
  constructor(
    private readonly port: WorkflowsPort,
    private readonly options: PortTransportOptions = {},
  ) {}

  private version(
    summary: WorkflowSummary,
    withActions: boolean,
  ): WorkflowVersion {
    return {
      id: summary.path,
      version: summary.fingerprint ?? "invalid",
      owner: LOCAL,
      created_at: 0,
      path: summary.path,
      problem: summary.problem,
      approval: {
        approved: summary.approved,
        fingerprint: summary.fingerprint,
      },
      definition: {
        name: summary.name,
        description: "",
        enabled: summary.enabled,
        repository: VAULT_ID,
        trigger: { on: triggerOf(summary) },
        labels: [],
        actions: withActions
          ? Array.from({ length: summary.actions }, (_, i) => ({
              id: `step-${i + 1}`,
              executor: { type: "command" as const, name: "" },
              inputs: {},
              timeout_seconds: 300,
            }))
          : [],
      },
    };
  }

  private run(run: WorkflowRun, ids: Map<string, WorkflowVersion>): JjRun {
    const owner = ids.get(run.workflow);
    const attempt: WorkflowAttempt = {
      id: run.id,
      owner: LOCAL,
      host: "This device",
      status: status(run.status),
      sequence: 1,
      started_at: run.created_ms,
      updated_at: run.finished_ms ?? run.created_ms,
      completed_at: run.finished_ms ?? null,
      result: "",
    };
    return {
      id: run.id,
      workflow: owner?.id ?? run.workflow,
      version: owner?.version ?? "",
      event: run.trigger === "manual" ? null : run.trigger,
      source: { repository: VAULT_ID, bookmark: null },
      requester: LOCAL,
      created_at: run.created_ms,
      attempts: [attempt],
    };
  }

  private evidence(runId: string, row: WorkflowEvidence): JjEvidence {
    const base = { id: `${runId}:${row.sequence}`, run: runId, attempt: runId };
    const data = row.data;
    if (data.kind === "log") {
      return {
        ...base,
        sequence: row.sequence,
        at: row.at_ms,
        data: {
          type: "log",
          step: data.step ?? null,
          stream: data.stream,
          text: data.text,
        },
      };
    }
    if (data.kind === "step") {
      return {
        ...base,
        sequence: row.sequence,
        at: row.at_ms,
        data: {
          type: "step",
          step: data.step,
          status: status(data.status),
          output: data.output ? { result: data.output } : {},
        },
      };
    }
    // Engine notes (for example why a run was skipped) read as run output.
    return {
      ...base,
      sequence: row.sequence,
      at: row.at_ms,
      data: {
        type: "log",
        step: null,
        stream: "stdout",
        text: `${data.text}\n`,
      },
    };
  }

  private async allEvidence(runId: string): Promise<JjEvidence[]> {
    const rows: JjEvidence[] = [];
    let cursor = 0;
    for (let guard = 0; guard < 1000; guard++) {
      const page = await this.port.evidence(runId, cursor, 500);
      rows.push(...page.evidence.map((row) => this.evidence(runId, row)));
      if (page.finished || page.evidence.length === 0) break;
      cursor = page.next_cursor;
    }
    return rows;
  }

  async page(query: WorkflowQuery): Promise<WorkflowPage> {
    const [summaries, runs] = await Promise.all([
      this.port.list(),
      this.port.runs(),
    ]);
    const catalog = summaries.map((s) => this.version(s, true));
    const byName = new Map(catalog.map((v) => [v.definition.name, v]));
    const limit = query.limit ?? DEFAULT_LIMIT;
    const offset = query.after ? Number(query.after) : 0;
    const base = {
      version: 1,
      repository: VAULT_ID,
      epoch: "1",
      root: null,
      event: null,
    };
    const position = digest(
      JSON.stringify([
        catalog.map((v) => [
          v.id,
          v.version,
          v.definition.enabled,
          v.approval?.approved,
          v.problem,
        ]),
        runs.map((r) => [r.id, r.status]),
      ]),
    );
    const at = query.at !== undefined ? Number(query.at) : position;

    if (query.run) {
      const run = runs.find((r) => r.id === query.run);
      if (!run)
        return {
          ...base,
          position: at,
          workflows: [],
          runs: [],
          evidence: [],
          next: null,
        };
      const owner = summaries.find((s) => s.name === run.workflow);
      const all = await this.allEvidence(run.id);
      const from =
        query.evidence_after !== undefined ? Number(query.evidence_after) : 0;
      const rows = query.after
        ? all.filter((row) => row.sequence > Number(query.after))
        : all.filter((row) => row.sequence >= from);
      const slice = rows.slice(0, limit);
      return {
        ...base,
        position: at,
        workflows: owner ? [this.version(owner, false)] : [],
        runs: [this.run(run, byName)],
        evidence: slice,
        next:
          rows.length > slice.length ? String(slice.at(-1)!.sequence) : null,
      };
    }

    if (query.workflow) {
      const owner = catalog.find((v) => v.id === query.workflow);
      const rows = runs
        .filter((r) => r.workflow === owner?.definition.name)
        .sort((a, b) => b.created_ms - a.created_ms);
      const slice = rows.slice(offset, offset + limit);
      return {
        ...base,
        position: at,
        workflows: owner ? [owner] : [],
        runs: slice.map((r) => this.run(r, byName)),
        evidence: [],
        next: offset + limit < rows.length ? String(offset + limit) : null,
      };
    }

    const slice = catalog.slice(offset, offset + limit);
    return {
      ...base,
      position: at,
      workflows: slice,
      runs: [],
      evidence: [],
      next: offset + limit < catalog.length ? String(offset + limit) : null,
    };
  }

  /** Requests already applied, so a retried request is never applied twice. */
  private readonly applied = new Set<string>();

  async apply(request: WorkflowRequest): Promise<WorkflowCommandOutcome> {
    if (this.applied.has(request.request_id)) return { status: "committed" };
    const outcome = await this.applyOnce(request);
    this.applied.add(request.request_id);
    return outcome;
  }

  private async applyOnce(
    request: WorkflowRequest,
  ): Promise<WorkflowCommandOutcome> {
    const command = request.command;
    if (command.type === "cancel") {
      await this.port.cancel(command.run);
      return { status: "committed" };
    }
    if (command.type === "retry") {
      const run = (await this.port.runs()).find((r) => r.id === command.run);
      if (!run) throw new ApiError("not_found", "Run does not exist");
      const steps =
        command.scope === "failed" ? await this.failedSteps(run.id) : undefined;
      if (steps && steps.length === 0)
        throw new ApiError("invalid_request", "The run has no failed jobs");
      const started = await this.port.run(run.workflow, { steps });
      this.options.started?.(started);
      return { status: "committed" };
    }
    if (command.type === "put") {
      await this.setEnabled(command.workflow, command.definition.enabled);
      return { status: "committed" };
    }
    throw new ApiError(
      "invalid_request",
      "Removing workflows is not supported yet",
    );
  }

  /** Action ids whose last reported step status was failed. */
  private async failedSteps(runId: string): Promise<string[]> {
    const status = new Map<string, string>();
    let after = 0;
    for (;;) {
      const page = await this.port.evidence(runId, after, 500);
      for (const row of page.evidence)
        if (row.data.kind === "step")
          status.set(row.data.step, row.data.status);
      if (page.finished || page.next_cursor === after) break;
      after = page.next_cursor;
    }
    return [...status].filter(([, s]) => s === "failed").map(([id]) => id);
  }

  /** Flips `enabled:` in the definition text through the vault write. */
  private async setEnabled(path: string, enabled: boolean): Promise<void> {
    const text = await this.port.readSource(path);
    const line = `enabled: ${enabled}`;
    const next = /^enabled:.*$/m.test(text)
      ? text.replace(/^enabled:.*$/m, line)
      : text.replace(/^(name:.*)$/m, `$1\n${line}`);
    await this.port.writeSource(path, next);
  }

  status(requestId: string): Promise<WorkflowCommandOutcome> {
    return Promise.resolve({
      status: this.applied.has(requestId) ? "committed" : "not_known",
    });
  }

  /** Starts a manual run of a workflow by its catalog id (its path). */
  async start(workflowId: string): Promise<string> {
    const found = (await this.port.list()).find((s) => s.path === workflowId);
    if (!found) throw new ApiError("not_found", "Workflow does not exist");
    return this.port.run(found.name);
  }

  async approve(workflowId: string): Promise<void> {
    const found = (await this.port.list()).find((s) => s.path === workflowId);
    if (!found?.fingerprint)
      throw new ApiError("not_found", "Workflow does not exist");
    await this.port.approve(found.name, found.fingerprint);
  }

  async revoke(workflowId: string): Promise<void> {
    const found = (await this.port.list()).find((s) => s.path === workflowId);
    if (found) await this.port.revoke(found.name);
  }
}
