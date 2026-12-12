/**
 * Adapts the host's admitted native workflows session (LN-PLUG-161) to the
 * plugin port. Commands pass straight through; definition sources travel
 * through the vault because the engine only reads them.
 */
import type {
  NativeWorkflows,
  PluginTriggerDeclaration,
} from "@lapis-notes/api/native-workflows";
import {
  WorkflowsError,
  type CriteriaPreviewQuery,
  type CriteriaPreviewResult,
  type WorkflowEvidencePage,
  type WorkflowRun,
  type WorkflowsPort,
  type WorkflowSummary,
} from "./port";

/** The slice of the vault adapter the port needs. */
export type SourceStore = {
  exists(path: string): Promise<boolean>;
  read(path: string): Promise<string>;
  write(path: string, data: string): Promise<void>;
  mkdir(path: string, options?: { recursive: boolean }): Promise<void>;
};

const CODES = ["not_found", "conflict", "busy", "invalid", "unsupported"];
/** Protocol codes that name the same failure as a port code. */
const ALIASES: Record<string, WorkflowsError["code"]> = {
  invalid_request: "invalid",
  invalid_argument: "invalid",
};
const DIRECTORY = ".lapis/workflows";

function failure(error: unknown): WorkflowsError {
  if (error instanceof WorkflowsError) return error;
  const raw = (error as { code?: unknown } | null)?.code;
  const text = typeof raw === "string" ? raw.toLowerCase() : "";
  const code = CODES.find((c) => c === text) ?? ALIASES[text];
  const message = error instanceof Error ? error.message : String(error);
  return new WorkflowsError(
    (code as WorkflowsError["code"] | undefined) ?? "invalid",
    message,
  );
}

function inside(path: string): string {
  const clean = path.replace(/\\/g, "/");
  if (
    !clean.startsWith(`${DIRECTORY}/`) ||
    clean.split("/").includes("..") ||
    !/\.ya?ml$/.test(clean)
  )
    throw new WorkflowsError(
      "invalid",
      "Workflow sources live in .lapis/workflows as YAML files",
    );
  return clean;
}

export class NativeWorkflowsPort implements WorkflowsPort {
  constructor(
    private readonly native: NativeWorkflows,
    private readonly store: SourceStore,
  ) {}

  private async call<
    K extends
      | "workflows"
      | "runs"
      | "started"
      | "evidence"
      | "criteria_preview"
      | "plugin_triggers"
      | "done",
  >(command: Parameters<NativeWorkflows["call"]>[0], kind: K) {
    try {
      const value = await this.native.call(command);
      if (value.kind !== kind)
        throw new WorkflowsError("invalid", "Unexpected workflows reply");
      return value as Extract<typeof value, { kind: K }>;
    } catch (error) {
      throw failure(error);
    }
  }

  async list(): Promise<WorkflowSummary[]> {
    return (await this.call({ kind: "list" }, "workflows")).workflows;
  }

  async runs(workflow?: string): Promise<WorkflowRun[]> {
    return (await this.call({ kind: "runs", workflow }, "runs")).runs;
  }

  async run(workflow: string, options?: { steps?: string[] }): Promise<string> {
    // The engine runs whole workflows; a partial re-run would misreport.
    if (options?.steps?.length)
      throw new WorkflowsError(
        "unsupported",
        "Re-running selected steps is not supported by this host",
      );
    return (await this.call({ kind: "run", workflow }, "started")).run_id;
  }

  async cancel(runId: string): Promise<void> {
    await this.call({ kind: "cancel", run_id: runId }, "done");
  }

  async evidence(
    runId: string,
    after: number,
    limit = 500,
  ): Promise<WorkflowEvidencePage> {
    return (
      await this.call(
        { kind: "evidence", run_id: runId, after, limit },
        "evidence",
      )
    ).page;
  }

  async approve(workflow: string, fingerprint: string): Promise<void> {
    await this.call({ kind: "approve", workflow, fingerprint }, "done");
  }

  async revoke(workflow: string): Promise<void> {
    await this.call({ kind: "revoke", workflow }, "done");
  }

  /** Runs the criteria read-only on the host; nothing is saved or started. */
  async preview(
    query: CriteriaPreviewQuery,
    limit?: number,
  ): Promise<CriteriaPreviewResult> {
    const sql = query.sql?.trim();
    if (!sql && !query.filters)
      throw new WorkflowsError("invalid", "Nothing to preview");
    const criteria = sql
      ? ({ kind: "sql", sql } as const)
      : ({ kind: "filters", filters: query.filters } as const);
    const { preview } = await this.call(
      { kind: "criteria_preview", criteria, limit },
      "criteria_preview",
    );
    return {
      paths: preview.paths,
      total: preview.total,
      truncated: preview.truncated,
    };
  }

  /** Lists what the host registered; the host, not this plugin, registers them. */
  async pluginTriggers(): Promise<PluginTriggerDeclaration[]> {
    return (await this.call({ kind: "plugin_triggers" }, "plugin_triggers"))
      .triggers;
  }

  async readSource(path: string): Promise<string> {
    const clean = inside(path);
    if (!(await this.store.exists(clean)))
      throw new WorkflowsError("not_found", "Workflow file does not exist");
    return this.store.read(clean);
  }

  async writeSource(path: string, text: string): Promise<void> {
    const clean = inside(path);
    if (!(await this.store.exists(DIRECTORY)))
      await this.store.mkdir(DIRECTORY, { recursive: true });
    await this.store.write(clean, text);
  }
}
