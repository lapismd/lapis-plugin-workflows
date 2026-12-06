import { isTerminal } from "./model";
import { LogLines, type ConsoleLine } from "./log-lines";
import {
  WorkflowsError,
  type WorkflowEvidence,
  type WorkflowRun,
  type WorkflowsPort,
  type WorkflowSummary,
} from "./port";

export type Section = "workflows" | "runs";

export type StepView = {
  id: string;
  status: "running" | "completed" | "failed" | "cancelled";
  output?: string;
};

export type Detail = {
  evidence: WorkflowEvidence[];
  lines: readonly ConsoleLine[];
  steps: StepView[];
  notes: string[];
  cursor: number;
  finished: boolean;
};

export type Editing = {
  path: string;
  name: string;
  original: string;
  text: string;
  saving: boolean;
};

const POLL_MS = 500;

/** UI state over a `WorkflowsPort`. All port failures surface as `error`. */
export class WorkflowsController {
  section = $state<Section>("workflows");
  workflows = $state<WorkflowSummary[]>([]);
  runs = $state<WorkflowRun[]>([]);
  selectedRunId = $state<string | null>(null);
  detail = $state<Detail | null>(null);
  editing = $state<Editing | null>(null);
  filter = $state<string | null>(null);
  loading = $state(true);
  error = $state<string | null>(null);

  private reader = new LogLines();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(private readonly port: WorkflowsPort) {}

  readonly visibleRuns = $derived(
    this.filter
      ? this.runs.filter((r) => r.workflow === this.filter)
      : this.runs,
  );

  readonly selectedRun = $derived(
    this.runs.find((r) => r.id === this.selectedRunId) ?? null,
  );

  async start(): Promise<void> {
    await this.refresh();
    this.loading = false;
    this.schedule();
  }

  dispose(): void {
    this.disposed = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private schedule(): void {
    if (this.disposed) return;
    this.timer = setTimeout(() => {
      void this.tick().finally(() => this.schedule());
    }, POLL_MS);
  }

  private async tick(): Promise<void> {
    const active =
      this.runs.some((r) => !isTerminal(r.status)) ||
      (this.detail !== null && !this.detail.finished);
    if (!active) return;
    await this.refresh();
  }

  private fail(error: unknown): void {
    this.error =
      error instanceof WorkflowsError || error instanceof Error
        ? error.message
        : String(error);
  }

  async refresh(): Promise<void> {
    try {
      const [workflows, runs] = await Promise.all([
        this.port.list(),
        this.port.runs(),
      ]);
      if (this.disposed) return;
      this.workflows = workflows;
      this.runs = [...runs].sort((a, b) => b.created_ms - a.created_ms);
      this.error = null;
      await this.pull();
    } catch (error) {
      this.fail(error);
    }
  }

  /** Reads evidence for the selected run from the stored cursor. */
  private async pull(): Promise<void> {
    const id = this.selectedRunId;
    if (!id || !this.detail || this.detail.finished) return;
    for (let guard = 0; guard < 50; guard++) {
      const page = await this.port.evidence(id, this.detail.cursor, 200);
      if (this.disposed || this.selectedRunId !== id || !this.detail) return;
      const evidence = [...this.detail.evidence, ...page.evidence];
      this.detail = this.build(evidence, page.next_cursor, page.finished);
      if (page.finished || page.evidence.length === 0) return;
    }
  }

  private build(
    evidence: WorkflowEvidence[],
    cursor: number,
    finished: boolean,
  ): Detail {
    const steps = new Map<string, StepView>();
    const notes: string[] = [];
    for (const row of evidence) {
      if (row.data.kind === "step") {
        steps.set(row.data.step, {
          id: row.data.step,
          status: row.data.status,
          output: row.data.output,
        });
      } else if (row.data.kind === "note") notes.push(row.data.text);
    }
    return {
      evidence,
      lines: this.reader.read(evidence),
      steps: [...steps.values()],
      notes,
      cursor,
      finished,
    };
  }

  async openRun(id: string): Promise<void> {
    this.section = "runs";
    this.selectedRunId = id;
    this.reader = new LogLines();
    this.detail = this.build([], 0, false);
    try {
      await this.pull();
    } catch (error) {
      this.fail(error);
    }
  }

  closeRun(): void {
    this.selectedRunId = null;
    this.detail = null;
  }

  show(section: Section): void {
    this.section = section;
    if (section === "workflows") this.filter = null;
  }

  showRunsOf(workflow: string): void {
    this.section = "runs";
    this.filter = workflow;
    this.closeRun();
  }

  async run(workflow: string): Promise<void> {
    try {
      const id = await this.port.run(workflow);
      await this.refresh();
      await this.openRun(id);
    } catch (error) {
      this.fail(error);
    }
  }

  async cancel(runId: string): Promise<void> {
    try {
      await this.port.cancel(runId);
      await this.refresh();
    } catch (error) {
      this.fail(error);
    }
  }

  async approve(summary: WorkflowSummary): Promise<void> {
    if (!summary.fingerprint) return;
    try {
      await this.port.approve(summary.name, summary.fingerprint);
    } catch (error) {
      this.fail(error);
    }
    await this.refresh();
  }

  async revoke(summary: WorkflowSummary): Promise<void> {
    try {
      await this.port.revoke(summary.name);
    } catch (error) {
      this.fail(error);
    }
    await this.refresh();
  }

  async edit(summary: WorkflowSummary): Promise<void> {
    try {
      const text = await this.port.readSource(summary.path);
      this.editing = {
        path: summary.path,
        name: summary.name,
        original: text,
        text,
        saving: false,
      };
    } catch (error) {
      this.fail(error);
    }
  }

  async create(): Promise<void> {
    const taken = new Set(this.workflows.map((w) => w.path));
    let n = 1;
    while (taken.has(`.lapis/workflows/workflow-${n}.yml`)) n++;
    const path = `.lapis/workflows/workflow-${n}.yml`;
    const text = `name: Workflow ${n}\non: [manual]\nactions:\n  - id: step\n    run: echo hello\n`;
    this.editing = {
      path,
      name: `Workflow ${n}`,
      original: "",
      text,
      saving: false,
    };
  }

  closeEditor(): void {
    this.editing = null;
  }

  async save(): Promise<void> {
    const editing = this.editing;
    if (!editing) return;
    this.editing = { ...editing, saving: true };
    try {
      await this.port.writeSource(editing.path, editing.text);
      this.editing = null;
    } catch (error) {
      this.editing = { ...editing, saving: false };
      this.fail(error);
    }
    await this.refresh();
  }
}
