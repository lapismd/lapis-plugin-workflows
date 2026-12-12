import { parseDocument } from "yaml";
import { isTerminal, type RunStatus } from "./model";
import { previewCriteria, type NoteFixture } from "./memory-criteria";
import {
  WorkflowsError,
  type CriteriaPreviewQuery,
  type CriteriaPreviewResult,
  type WorkflowEvidence,
  type WorkflowEvidenceData,
  type WorkflowEvidencePage,
  type WorkflowRun,
  type WorkflowsPort,
  type WorkflowSummary,
} from "./port";

/** A finished run to show in history before anything is started. */
export type SeededRun = {
  workflow: string;
  status: Exclude<RunStatus, "pending" | "running" | "cancel_requested">;
  trigger?: string;
  /** How long ago it started, in minutes. */
  agoMinutes: number;
  durationSeconds?: number;
  logs?: { step: string; text: string; stream?: "stdout" | "stderr" }[];
};

export type MemoryWorkflowsOptions = {
  /** Finished runs recorded before the preview starts. */
  history?: SeededRun[];
  /** Definition files by vault path, e.g. `.lapis/workflows/a.yml`. */
  files?: Record<string, string>;
  /** Delay before each scripted step; 0 finishes steps on the next tick. */
  stepDelayMs?: number;
  now?: () => number;
  /** At most this many runs run at once, as the native service does. */
  maxRunning?: number;
  /** Notes the criteria preview searches. */
  notes?: NoteFixture[];
};

type Parsed = {
  name: string;
  enabled: boolean;
  triggers: string[];
  actions: {
    id: string;
    run: string;
    uses?: string;
    with?: Record<string, unknown>;
  }[];
  /** Everything the approval fingerprint covers beyond names. */
  signature: unknown;
};

type Stored = { run: WorkflowRun; evidence: WorkflowEvidence[] };

/** FNV-1a; stands in for the native SHA-256 fingerprint. */
function digest(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/** Reads what the preview needs; the native engine owns real parsing. */
export function parseDefinition(text: string): Parsed | string {
  const doc = parseDocument(text, { uniqueKeys: true });
  if (doc.errors.length) return doc.errors[0]!.message;
  const value = doc.toJS({ maxAliasCount: 16 }) as Record<
    string,
    unknown
  > | null;
  if (!value || typeof value !== "object") return "Definition needs a name";
  const name = typeof value.name === "string" ? value.name.trim() : "";
  if (!name) return "Definition needs a name";
  const enabled = value.enabled !== false;
  const on = Array.isArray(value.on) ? value.on : [];
  const triggers = on
    .map((t) =>
      typeof t === "string"
        ? t
        : t && typeof t === "object"
          ? (Object.keys(t)[0] ?? "")
          : "",
    )
    .filter(Boolean);
  if (!triggers.length) return "Definition needs at least one trigger";
  const raw = Array.isArray(value.actions) ? value.actions : [];
  const actions: Parsed["actions"] = [];
  const ids = new Set<string>();
  for (const item of raw as Record<string, unknown>[]) {
    const id = String(item?.id ?? "");
    if (!id) continue;
    if (ids.has(id)) return `duplicate action id ${id}`;
    ids.add(id);
    const uses = typeof item.uses === "string" ? item.uses : undefined;
    const run = typeof item.run === "string" ? item.run.trim() : "";
    if (!uses && !run) continue;
    const inputs =
      item.with && typeof item.with === "object"
        ? (item.with as Record<string, unknown>)
        : undefined;
    actions.push({ id, run, uses, with: inputs });
  }
  if (!actions.length) return "Definition needs at least one action";
  return {
    name,
    enabled,
    triggers,
    actions,
    signature: [on, value.when ?? null, raw],
  };
}

/** The log line a scripted step prints in place of real work. */
function describeStep(a: Parsed["actions"][number]): string {
  const w = a.with ?? {};
  if (a.uses === "delay") return `waiting ${String(w.duration ?? "")}`;
  if (a.uses === "webhook")
    return `${String(w.method ?? "POST")} ${String(w.url ?? "")}`;
  if (a.uses === "set-metadata")
    return `set metadata on ${String(w.path ?? "the event note")}`;
  return `$ ${a.run}`;
}

/**
 * In-memory workflows adapter: definitions from supplied files, approvals bound
 * to a fingerprint, and scripted runs that stream evidence. It enforces the
 * same rules as the native service so the UI can be exercised end to end.
 */
export class MemoryWorkflows implements WorkflowsPort {
  private readonly files = new Map<string, string>();
  private readonly approvals = new Map<string, string>();
  private readonly stored: Stored[] = [];
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly stepDelayMs: number;
  private readonly now: () => number;
  private readonly maxRunning: number;
  private readonly notes: NoteFixture[];
  private nextId = 1;

  constructor(options: MemoryWorkflowsOptions = {}) {
    for (const [path, text] of Object.entries(options.files ?? {})) {
      this.files.set(path, text);
    }
    this.stepDelayMs = options.stepDelayMs ?? 400;
    this.now = options.now ?? Date.now;
    this.maxRunning = options.maxRunning ?? 4;
    this.notes = options.notes ?? [];
    for (const seed of options.history ?? []) this.seed(seed);
  }

  private seed(seed: SeededRun): void {
    const created = this.now() - seed.agoMinutes * 60_000;
    const finished = created + (seed.durationSeconds ?? 4) * 1000;
    const evidence: WorkflowEvidence[] = [];
    const add = (data: WorkflowEvidenceData) =>
      evidence.push({ sequence: evidence.length + 1, at_ms: created, data });
    const steps = [...new Set((seed.logs ?? []).map((log) => log.step))];
    for (const step of steps) {
      add({ kind: "step", step, status: "running" });
      for (const log of seed.logs!.filter((l) => l.step === step))
        add({
          kind: "log",
          step,
          stream: log.stream ?? "stdout",
          text: log.text,
        });
      add({
        kind: "step",
        step,
        status:
          seed.status === "failed" && step === steps.at(-1)
            ? "failed"
            : "completed",
      });
    }
    if (seed.status === "skipped")
      add({
        kind: "note",
        text: "Skipped: the current commands are not approved.",
      });
    this.stored.push({
      run: {
        id: `run-${this.nextId++}`,
        workflow: seed.workflow,
        status: seed.status,
        trigger: seed.trigger ?? "manual",
        created_ms: created,
        finished_ms: finished,
      },
      evidence,
    });
  }

  dispose(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }

  private entries(): { path: string; text: string; parsed: Parsed | string }[] {
    return [...this.files.entries()]
      .filter(([path]) => /^\.lapis\/workflows\/[^/]+\.ya?ml$/.test(path))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([path, text]) => ({ path, text, parsed: parseDefinition(text) }));
  }

  private summary(entry: ReturnType<MemoryWorkflows["entries"]>[number]) {
    const file = entry.path.split("/").pop()!;
    if (typeof entry.parsed === "string") {
      return {
        name: file,
        path: entry.path,
        enabled: false,
        approved: false,
        triggers: [],
        actions: 0,
        problem: entry.parsed,
      } satisfies WorkflowSummary;
    }
    const fingerprint = digest(JSON.stringify(entry.parsed.signature));
    return {
      name: entry.parsed.name,
      path: entry.path,
      enabled: entry.parsed.enabled,
      fingerprint,
      approved: this.approvals.get(entry.parsed.name) === fingerprint,
      triggers: entry.parsed.triggers,
      actions: entry.parsed.actions.length,
    } satisfies WorkflowSummary;
  }

  list(): Promise<WorkflowSummary[]> {
    return Promise.resolve(this.entries().map((e) => this.summary(e)));
  }

  runs(workflow?: string): Promise<WorkflowRun[]> {
    return Promise.resolve(
      this.stored
        .map((s) => ({ ...s.run }))
        .filter((r) => !workflow || r.workflow === workflow),
    );
  }

  private find(runId: string): Stored {
    const found = this.stored.find((s) => s.run.id === runId);
    if (!found) throw new WorkflowsError("not_found", "Run does not exist");
    return found;
  }

  private append(item: Stored, data: WorkflowEvidenceData): void {
    if (isTerminal(item.run.status)) return;
    item.evidence.push({
      sequence: item.evidence.length + 1,
      at_ms: this.now(),
      data,
    });
  }

  private finish(item: Stored, status: RunStatus): void {
    if (isTerminal(item.run.status)) return;
    item.run.status = status;
    item.run.finished_ms = this.now();
  }

  run(workflow: string, options?: { steps?: string[] }): Promise<string> {
    const entry = this.entries().find(
      (e) => typeof e.parsed !== "string" && e.parsed.name === workflow,
    );
    if (!entry || typeof entry.parsed === "string") {
      return Promise.reject(
        new WorkflowsError("not_found", "Workflow does not exist"),
      );
    }
    const running = this.stored.filter((s) => !isTerminal(s.run.status));
    if (running.length >= this.maxRunning) {
      return Promise.reject(new WorkflowsError("busy", "Too many runs"));
    }
    const summary = this.summary(entry);
    const item: Stored = {
      run: {
        id: `run-${this.nextId++}`,
        workflow,
        status: "pending",
        trigger: "manual",
        created_ms: this.now(),
      },
      evidence: [],
    };
    this.stored.push(item);
    const parsed = entry.parsed;
    if (!summary.enabled || !summary.approved) {
      this.append(item, {
        kind: "note",
        text: summary.enabled
          ? "Skipped: the current commands are not approved."
          : "Skipped: the workflow is disabled.",
      });
      this.finish(item, "skipped");
    } else {
      const only = options?.steps;
      this.script(
        item,
        only
          ? parsed.actions.filter((a) => only.includes(a.id))
          : parsed.actions,
      );
    }
    return Promise.resolve(item.run.id);
  }

  /** Each action runs as a step; a command containing `fail` exits non-zero. */
  private script(item: Stored, actions: Parsed["actions"]): void {
    item.run.status = "running";
    const queue = [...actions];
    const next = (): void => {
      if (isTerminal(item.run.status)) return;
      const action = queue.shift();
      if (!action) return this.finish(item, "completed");
      this.append(item, { kind: "step", step: action.id, status: "running" });
      this.later(() => {
        if (isTerminal(item.run.status)) return;
        this.append(item, {
          kind: "log",
          step: action.id,
          stream: "stdout",
          text: `${describeStep(action)}\n`,
        });
        if (/\bfail\b/.test(action.run + JSON.stringify(action.with ?? {}))) {
          this.append(item, {
            kind: "log",
            step: action.id,
            stream: "stderr",
            text: "\u001b[31merror:\u001b[0m command exited with status 1\n",
          });
          this.append(item, {
            kind: "step",
            step: action.id,
            status: "failed",
            output: "exit 1",
          });
          return this.finish(item, "failed");
        }
        this.append(item, {
          kind: "log",
          step: action.id,
          stream: "stdout",
          text: "done\n",
        });
        this.append(item, {
          kind: "step",
          step: action.id,
          status: "completed",
        });
        next();
      });
    };
    this.later(next);
  }

  private later(fn: () => void): void {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      fn();
    }, this.stepDelayMs);
    this.timers.add(timer);
  }

  cancel(runId: string): Promise<void> {
    const item = this.find(runId);
    if (!isTerminal(item.run.status)) {
      this.append(item, { kind: "note", text: "Cancelled by request." });
      this.finish(item, "cancelled");
    }
    return Promise.resolve();
  }

  evidence(
    runId: string,
    after: number,
    limit = 100,
  ): Promise<WorkflowEvidencePage> {
    const item = this.find(runId);
    const rows = item.evidence
      .filter((row) => row.sequence > after)
      .slice(0, Math.max(1, Math.min(limit, 500)));
    const next = rows.at(-1)?.sequence ?? after;
    return Promise.resolve({
      run_id: runId,
      evidence: rows.map((row) => ({ ...row })),
      next_cursor: next,
      finished: isTerminal(item.run.status) && next >= item.evidence.length,
    });
  }

  approve(workflow: string, fingerprint: string): Promise<void> {
    const entry = this.entries()
      .map((e) => this.summary(e))
      .find((s) => s.name === workflow);
    if (!entry?.fingerprint) {
      return Promise.reject(
        new WorkflowsError("not_found", "Workflow does not exist"),
      );
    }
    if (entry.fingerprint !== fingerprint) {
      return Promise.reject(
        new WorkflowsError("conflict", "Workflow changed since it was listed"),
      );
    }
    this.approvals.set(workflow, fingerprint);
    return Promise.resolve();
  }

  revoke(workflow: string): Promise<void> {
    this.approvals.delete(workflow);
    return Promise.resolve();
  }

  readSource(path: string): Promise<string> {
    const text = this.files.get(path);
    return text === undefined
      ? Promise.reject(new WorkflowsError("not_found", "File does not exist"))
      : Promise.resolve(text);
  }

  preview(
    query: CriteriaPreviewQuery,
    limit = 20,
  ): Promise<CriteriaPreviewResult> {
    try {
      return Promise.resolve(previewCriteria(this.notes, query, limit));
    } catch (error) {
      return Promise.reject(error);
    }
  }

  writeSource(path: string, text: string): Promise<void> {
    if (!/^\.lapis\/workflows\/[^/]+\.ya?ml$/.test(path)) {
      return Promise.reject(
        new WorkflowsError("invalid", "Definitions live in .lapis/workflows"),
      );
    }
    this.files.set(path, text);
    return Promise.resolve();
  }
}
