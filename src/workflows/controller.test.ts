import { afterEach, describe, expect, it } from "vitest";
import { WorkflowsController } from "./controller.svelte";
import { LogLines } from "./log-lines";
import { MemoryWorkflows } from "./memory-workflows";
import { WorkflowsError } from "./port";

const DEF = (name: string, run: string) =>
  `name: ${name}\non: [manual]\nactions:\n  - id: a\n    run: ${run}\n`;
const FILES = {
  ".lapis/workflows/ok.yml": DEF("Ok", "echo hi"),
  ".lapis/workflows/bad.yml": DEF("Bad", "fail"),
  ".lapis/workflows/broken.yml": "name: Broken\n",
};

const adapters: MemoryWorkflows[] = [];
function memory(files: Record<string, string> = FILES) {
  const port = new MemoryWorkflows({ files, stepDelayMs: 1, maxRunning: 2 });
  adapters.push(port);
  return port;
}
afterEach(() => adapters.splice(0).forEach((a) => a.dispose()));

async function settle(port: MemoryWorkflows, id: string) {
  for (let i = 0; i < 200; i++) {
    const run = (await port.runs()).find((r) => r.id === id)!;
    if (["completed", "failed", "cancelled", "skipped"].includes(run.status))
      return run;
    await new Promise((r) => setTimeout(r, 2));
  }
  throw new Error("run did not finish");
}

describe("MemoryWorkflows", () => {
  it("lists valid and broken definitions", async () => {
    const list = await memory().list();
    expect(list.map((w) => w.name)).toEqual(["Bad", "broken.yml", "Ok"]);
    expect(list.find((w) => w.name === "broken.yml")?.problem).toBeTruthy();
    expect(list.find((w) => w.name === "Ok")?.approved).toBe(false);
  });

  it("skips unapproved runs and runs approved ones to completion", async () => {
    const port = memory();
    const skipped = await settle(port, await port.run("Ok"));
    expect(skipped.status).toBe("skipped");
    const [ok] = (await port.list()).filter((w) => w.name === "Ok");
    await port.approve("Ok", ok!.fingerprint!);
    expect((await settle(port, await port.run("Ok"))).status).toBe("completed");
  });

  it("fails a command that fails and keeps stderr evidence", async () => {
    const port = memory();
    const bad = (await port.list()).find((w) => w.name === "Bad")!;
    await port.approve("Bad", bad.fingerprint!);
    const id = await port.run("Bad");
    expect((await settle(port, id)).status).toBe("failed");
    const page = await port.evidence(id, 0);
    expect(page.finished).toBe(true);
    expect(
      page.evidence.some(
        (e) => e.data.kind === "log" && e.data.stream === "stderr",
      ),
    ).toBe(true);
  });

  it("rejects a stale fingerprint and withdraws approval when edited", async () => {
    const port = memory();
    await expect(port.approve("Ok", "stale")).rejects.toMatchObject({
      code: "conflict",
    });
    const ok = (await port.list()).find((w) => w.name === "Ok")!;
    await port.approve("Ok", ok.fingerprint!);
    await port.writeSource(ok.path, DEF("Ok", "echo changed"));
    expect((await port.list()).find((w) => w.name === "Ok")?.approved).toBe(
      false,
    );
  });

  it("pages evidence by cursor, one row each", async () => {
    const port = memory();
    const ok = (await port.list()).find((w) => w.name === "Ok")!;
    await port.approve("Ok", ok.fingerprint!);
    const id = await port.run("Ok");
    await settle(port, id);
    const seen: number[] = [];
    let cursor = 0;
    for (;;) {
      const page = await port.evidence(id, cursor, 2);
      seen.push(...page.evidence.map((e) => e.sequence));
      cursor = page.next_cursor;
      if (page.finished) break;
    }
    expect(seen).toEqual(seen.map((_, i) => i + 1));
    expect(seen.length).toBeGreaterThan(2);
  });

  it("bounds concurrency and cancels a running run", async () => {
    const port = new MemoryWorkflows({
      files: FILES,
      stepDelayMs: 10_000,
      maxRunning: 1,
    });
    adapters.push(port);
    const ok = (await port.list()).find((w) => w.name === "Ok")!;
    await port.approve("Ok", ok.fingerprint!);
    const id = await port.run("Ok");
    await expect(port.run("Ok")).rejects.toBeInstanceOf(WorkflowsError);
    await port.cancel(id);
    expect((await port.runs())[0]!.status).toBe("cancelled");
  });
});

describe("LogLines", () => {
  const row = (
    sequence: number,
    text: string,
    stream: "stdout" | "stderr" = "stdout",
  ) => ({
    sequence,
    at_ms: 0,
    data: { kind: "log" as const, step: "a", stream, text },
  });

  it("strips colour, joins split chunks and honours carriage returns", () => {
    const lines = new LogLines();
    lines.read([
      row(1, "\u001b[31mred\u001b[0m par"),
      row(2, "tial\n"),
      row(3, "50%\r100%\n"),
    ]);
    expect(lines.read([]).map((l) => l.text)).toEqual(["red partial", "100%"]);
  });

  it("ignores rows it already read", () => {
    const lines = new LogLines();
    const rows = [row(1, "one\n")];
    lines.read(rows);
    lines.read(rows);
    expect(lines.read(rows)).toHaveLength(1);
  });
});

describe("WorkflowsController", () => {
  it("loads, runs, streams a run to its end and stops polling", async () => {
    const port = memory();
    const controller = new WorkflowsController(port);
    await controller.start();
    const ok = controller.workflows.find((w) => w.name === "Ok")!;
    await controller.approve(ok);
    await controller.run("Ok");
    expect(controller.selectedRunId).not.toBeNull();
    for (let i = 0; i < 200 && !controller.detail?.finished; i++) {
      await controller.refresh();
      await new Promise((r) => setTimeout(r, 2));
    }
    expect(controller.detail?.finished).toBe(true);
    expect(controller.selectedRun?.status).toBe("completed");
    expect(controller.detail?.steps).toEqual([
      { id: "a", status: "completed", output: undefined },
    ]);
    expect(controller.detail?.lines.map((l) => l.text)).toEqual([
      "$ echo hi",
      "done",
    ]);
    controller.dispose();
  });

  it("surfaces a port failure as an error and recovers", async () => {
    const port = memory();
    const controller = new WorkflowsController(port);
    await controller.start();
    await controller.run("Missing");
    expect(controller.error).toBe("Workflow does not exist");
    await controller.refresh();
    expect(controller.error).toBeNull();
    controller.dispose();
  });

  it("saves an edited definition and keeps an invalid file editable", async () => {
    const port = memory();
    const controller = new WorkflowsController(port);
    await controller.start();
    await controller.create();
    controller.editing!.text = "not a workflow";
    await controller.save();
    const saved = controller.workflows.find((w) =>
      w.path.endsWith("workflow-1.yml"),
    )!;
    expect(saved.problem).toBeTruthy();
    await controller.edit(saved);
    expect(controller.editing?.text).toBe("not a workflow");
    controller.dispose();
  });
});
