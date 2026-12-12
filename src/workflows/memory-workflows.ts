import type { PluginTriggerDeclaration } from "@lapis-notes/api/native-workflows";
import { parseDocument } from "yaml";
import { isTerminal, type RunStatus } from "./model";
import type { PluginActionInput } from "./plugin-capability";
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

/** An action the engine knows because an enabled plugin declared it. */
export type KnownPluginAction = {
  id: string;
  input?: Record<string, PluginActionInput>;
};

/** A plugin trigger occurrence the preview raises on its own. */
export type SimulatedOccurrence = {
  trigger: string;
  payload: Record<string, unknown>;
  /** Delay after the adapter starts, in milliseconds. */
  afterMs?: number;
};

/** What the engine accepts from plugins (LN-PLUG-182). */
export type PluginRegistry = {
  triggers: ReadonlySet<string>;
  actions: ReadonlyMap<string, KnownPluginAction>;
};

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
  /** Plugin triggers the host registered with the engine. */
  pluginTriggers?: PluginTriggerDeclaration[];
  /** Plugin actions the engine knows from manifests. */
  pluginActions?: KnownPluginAction[];
  /** Occurrences raised once after the adapter starts. */
  occurrences?: SimulatedOccurrence[];
};

type Parsed = {
  name: string;
  enabled: boolean;
  triggers: string[];
  /** Ids named by `plugin` triggers, with their conditions. */
  plugin: { trigger: string; where?: string }[];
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
export function parseDefinition(
  text: string,
  plugins?: PluginRegistry,
): Parsed | string {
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
  const plugin: Parsed["plugin"] = [];
  for (const entry of on) {
    if (!entry || typeof entry !== "object" || !("plugin" in entry)) continue;
    const body = (entry as { plugin?: unknown }).plugin;
    const id =
      body && typeof body === "object"
        ? (body as Record<string, unknown>).trigger
        : undefined;
    if (typeof id !== "string" || !id)
      return "A plugin trigger needs a trigger id";
    if (plugins && !plugins.triggers.has(id))
      return `Unknown plugin trigger ${id}`;
    const where = (body as Record<string, unknown>).where;
    if (where !== undefined && typeof where !== "string")
      return `The condition of plugin trigger ${id} must be text`;
    plugin.push({ trigger: id, where });
  }
  const raw = Array.isArray(value.actions) ? value.actions : [];
  const actions: Parsed["actions"] = [];
  const ids = new Set<string>();
  for (const item of raw as Record<string, unknown>[]) {
    const id = String(item?.id ?? "");
    if (!id) continue;
    if (ids.has(id)) return `duplicate action id ${id}`;
    ids.add(id);
    // The step-level `plugin-action` map is the same step as `uses:` + `with:`.
    const stepLevel = item["plugin-action"];
    const hasStepLevel = !!stepLevel && typeof stepLevel === "object";
    const uses = hasStepLevel
      ? "plugin-action"
      : typeof item.uses === "string"
        ? item.uses
        : undefined;
    const run = typeof item.run === "string" ? item.run.trim() : "";
    if (!uses && !run) continue;
    const source = hasStepLevel ? stepLevel : item.with;
    const inputs =
      source && typeof source === "object"
        ? (source as Record<string, unknown>)
        : undefined;
    if (uses === "plugin-action" && plugins) {
      const problem = pluginActionProblem(plugins, id, inputs);
      if (problem) return problem;
    }
    actions.push({ id, run, uses, with: inputs });
  }
  if (!actions.length) return "Definition needs at least one action";
  return {
    name,
    enabled,
    triggers,
    plugin,
    actions,
    signature: [on, value.when ?? null, raw],
  };
}

const TYPE_OF = (v: unknown) => (v === null ? "null" : typeof v);

/** An unknown action, an undeclared or missing input, or a mistyped value. */
function pluginActionProblem(
  plugins: PluginRegistry,
  step: string,
  inputs: Record<string, unknown> | undefined,
): string | undefined {
  const name = inputs?.action;
  if (typeof name !== "string" || !name)
    return `Step ${step} needs a plugin action`;
  const known = plugins.actions.get(name);
  if (!known) return `Unknown plugin action ${name}`;
  const given =
    inputs?.input && typeof inputs.input === "object"
      ? (inputs.input as Record<string, unknown>)
      : {};
  const declared = known.input ?? {};
  for (const [key, value] of Object.entries(given)) {
    const spec = declared[key];
    if (!spec) return `Plugin action ${name} has no input ${key}`;
    // A template is resolved by the engine when the run starts.
    if (typeof value === "string" && value.includes("${{")) continue;
    if (TYPE_OF(value) !== spec.type)
      return `Input ${key} of ${name} must be a ${spec.type}`;
  }
  for (const [key, spec] of Object.entries(declared))
    if (spec.required && given[key] === undefined)
      return `Plugin action ${name} needs input ${key}`;
  return undefined;
}

const clause = /^(event(?:\.[A-Za-z_][\w]*)+)\s*(==|!=)\s*(.+)$/;

/**
 * Evaluates the small condition subset the preview understands: equality and
 * inequality over `event` joined by `&&`. The native engine owns the language.
 */
export function evaluateWhere(
  where: string,
  event: { payload: Record<string, unknown> },
): boolean {
  return where.split("&&").every((part) => {
    const m = clause.exec(part.trim());
    if (!m) throw Error("Unsupported condition");
    const path = m[1]!.split(".").slice(1);
    let value: unknown = event;
    for (const key of path)
      value = (value as Record<string, unknown> | undefined)?.[key];
    const raw = m[3]!.trim();
    const literal = /^'.*'$|^".*"$/.test(raw)
      ? raw.slice(1, -1)
      : raw === "true"
        ? true
        : raw === "false"
          ? false
          : Number.isFinite(Number(raw))
            ? Number(raw)
            : raw;
    return m[2] === "==" ? value === literal : value !== literal;
  });
}

/** The log line a scripted step prints in place of real work. */
function describeStep(a: Parsed["actions"][number]): string {
  const w = a.with ?? {};
  if (a.uses === "delay") return `waiting ${String(w.duration ?? "")}`;
  if (a.uses === "webhook")
    return `${String(w.method ?? "POST")} ${String(w.url ?? "")}`;
  if (a.uses === "plugin-action")
    return `plugin action ${String(w.action ?? "")} ${JSON.stringify(w.input ?? {})}`;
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
  private readonly triggers: PluginTriggerDeclaration[];
  private readonly registry: PluginRegistry;
  private nextId = 1;

  constructor(options: MemoryWorkflowsOptions = {}) {
    for (const [path, text] of Object.entries(options.files ?? {})) {
      this.files.set(path, text);
    }
    this.stepDelayMs = options.stepDelayMs ?? 400;
    this.now = options.now ?? Date.now;
    this.maxRunning = options.maxRunning ?? 4;
    this.notes = options.notes ?? [];
    this.triggers = options.pluginTriggers ?? [];
    this.registry = {
      triggers: new Set(this.triggers.map((t) => t.id)),
      actions: new Map((options.pluginActions ?? []).map((a) => [a.id, a])),
    };
    for (const seed of options.history ?? []) this.seed(seed);
    for (const occurrence of options.occurrences ?? []) {
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        void this.firePluginTrigger(occurrence.trigger, occurrence.payload);
      }, occurrence.afterMs ?? 200);
      this.timers.add(timer);
    }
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
      .map(([path, text]) => ({
        path,
        text,
        parsed: parseDefinition(text, this.registry),
      }));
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
    return Promise.resolve(
      this.start(entry, entry.parsed, "manual", { steps: options?.steps }),
    );
  }

  private start(
    entry: ReturnType<MemoryWorkflows["entries"]>[number],
    parsed: Parsed,
    trigger: string,
    options: { steps?: string[]; skip?: string } = {},
  ): string {
    const summary = this.summary(entry);
    const item: Stored = {
      run: {
        id: `run-${this.nextId++}`,
        workflow: parsed.name,
        status: "pending",
        trigger,
        created_ms: this.now(),
      },
      evidence: [],
    };
    this.stored.push(item);
    const skip =
      options.skip ??
      (!summary.enabled
        ? "Skipped: the workflow is disabled."
        : !summary.approved
          ? "Skipped: the current commands are not approved."
          : undefined);
    if (skip) {
      this.append(item, { kind: "note", text: skip });
      this.finish(item, "skipped");
    } else {
      const only = options.steps;
      this.script(
        item,
        only
          ? parsed.actions.filter((a) => only.includes(a.id))
          : parsed.actions,
      );
    }
    return item.run.id;
  }

  /**
   * Raises one occurrence of a registered plugin trigger. Every definition
   * listening for it gets a run; a false condition or a missing approval
   * records a skipped run instead of executing steps.
   */
  firePluginTrigger(
    trigger: string,
    payload: Record<string, unknown>,
  ): Promise<string[]> {
    if (!this.registry.triggers.has(trigger))
      return Promise.reject(
        new WorkflowsError("not_found", `Unknown plugin trigger ${trigger}`),
      );
    const ids: string[] = [];
    for (const entry of this.entries()) {
      const parsed = entry.parsed;
      if (typeof parsed === "string") continue;
      for (const listener of parsed.plugin.filter(
        (p) => p.trigger === trigger,
      )) {
        let skip: string | undefined;
        try {
          if (listener.where && !evaluateWhere(listener.where, { payload }))
            skip = "Skipped: the condition was false.";
        } catch {
          skip = "Skipped: the condition could not be evaluated.";
        }
        ids.push(this.start(entry, parsed, `plugin:${trigger}`, { skip }));
      }
    }
    return Promise.resolve(ids);
  }

  pluginTriggers(): Promise<PluginTriggerDeclaration[]> {
    return Promise.resolve(this.triggers.map((t) => ({ ...t })));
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
