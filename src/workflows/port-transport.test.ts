import { afterEach, describe, expect, it } from "vitest";
import { MemoryWorkflows } from "./memory-workflows";
import { PortWorkflowTransport, VAULT_ID } from "./port-transport";

const DEF = (name: string, run: string) =>
  `name: ${name}\non: [manual]\nactions:\n  - id: a\n    run: ${run}\n`;
const FILES = {
  ".lapis/workflows/ok.yml": DEF("Ok", "echo hi"),
  ".lapis/workflows/broken.yml": "name: Broken\n",
};

const ports: MemoryWorkflows[] = [];
function setup() {
  const port = new MemoryWorkflows({
    files: FILES,
    stepDelayMs: 1,
    maxRunning: 2,
  });
  ports.push(port);
  return { port, transport: new PortWorkflowTransport(port) };
}
afterEach(() => ports.splice(0).forEach((p) => p.dispose()));

async function finish(port: MemoryWorkflows, id: string) {
  for (let i = 0; i < 300; i++) {
    const run = (await port.runs()).find((r) => r.id === id)!;
    if (["completed", "failed", "cancelled", "skipped"].includes(run.status))
      return;
    await new Promise((r) => setTimeout(r, 2));
  }
  throw new Error("run did not finish");
}

describe("PortWorkflowTransport", () => {
  it("serves the catalog with ids, approval state and problems", async () => {
    const { transport } = setup();
    const page = await transport.page({ limit: 10 });
    expect(page.repository).toBe(VAULT_ID);
    const ok = page.workflows.find((w) => w.definition.name === "Ok")!;
    expect(ok.id).toBe(".lapis/workflows/ok.yml");
    expect(ok.approval?.approved).toBe(false);
    expect(ok.definition.actions).toHaveLength(1);
    expect(page.workflows.find((w) => w.problem)?.path).toBe(
      ".lapis/workflows/broken.yml",
    );
  });

  it("pages the catalog with a stable position", async () => {
    const { transport } = setup();
    const first = await transport.page({ limit: 1 });
    expect(first.next).toBe("1");
    const second = await transport.page({
      at: first.position,
      after: first.next!,
      limit: 1,
    });
    expect(second.position).toBe(first.position);
    expect(second.next).toBeNull();
    expect(second.workflows[0]!.id).not.toBe(first.workflows[0]!.id);
  });

  it("starts a run, lists it under its workflow and pages its evidence", async () => {
    const { port, transport } = setup();
    await transport.approve(".lapis/workflows/ok.yml");
    const id = await transport.start(".lapis/workflows/ok.yml");
    await finish(port, id);

    const history = await transport.page({
      workflow: ".lapis/workflows/ok.yml",
    });
    expect(history.runs.map((r) => r.id)).toEqual([id]);
    expect(history.runs[0]!.workflow).toBe(".lapis/workflows/ok.yml");
    expect(history.runs[0]!.attempts[0]).toMatchObject({
      id,
      status: "completed",
    });

    const detail = await transport.page({ run: id, limit: 2 });
    expect(detail.runs[0]!.id).toBe(id);
    expect(detail.evidence).toHaveLength(2);
    expect(detail.next).not.toBeNull();
    const rest = await transport.page({
      run: id,
      at: detail.position,
      after: detail.next!,
      limit: 100,
    });
    const all = [...detail.evidence, ...rest.evidence];
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
    expect(all.every((e) => e.run === id && e.attempt === id)).toBe(true);
    expect(all.some((e) => e.data.type === "step")).toBe(true);
    expect(all.some((e) => e.data.type === "log")).toBe(true);
  });

  it("echoes a requested position so snapshot checks hold", async () => {
    const { transport } = setup();
    const page = await transport.page({ at: 42, limit: 10 });
    expect(page.position).toBe(42);
  });

  it("toggles enabled through the definition file", async () => {
    const { port, transport } = setup();
    const ok = (await transport.page({})).workflows.find(
      (w) => w.definition.name === "Ok",
    )!;
    const result = await transport.apply({
      version: 1,
      request_id: "r1",
      command: {
        type: "put",
        workflow: ok.id,
        expected: ok.version,
        definition: { ...ok.definition, enabled: false },
      },
    });
    expect(result.status).toBe("committed");
    expect(await port.readSource(ok.id)).toContain("enabled: false");
    expect((await port.list()).find((w) => w.name === "Ok")?.enabled).toBe(
      false,
    );
  });

  it("rejects removal and unknown workflows", async () => {
    const { transport } = setup();
    await expect(
      transport.apply({
        version: 1,
        request_id: "r2",
        command: { type: "remove", workflow: "x", expected: "y" },
      }),
    ).rejects.toMatchObject({ code: "invalid_request" });
    await expect(transport.start("missing.yml")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("reports a cancelled run in its run page", async () => {
    const port = new MemoryWorkflows({
      files: FILES,
      stepDelayMs: 60_000,
      maxRunning: 2,
    });
    ports.push(port);
    const transport = new PortWorkflowTransport(port);
    await transport.approve(".lapis/workflows/ok.yml");
    const id = await transport.start(".lapis/workflows/ok.yml");
    expect(
      (await transport.page({ run: id })).runs[0]!.attempts[0]!.status,
    ).toBe("running");
    await transport.apply({
      version: 1,
      request_id: "c",
      command: { type: "cancel", run: id },
    });
    const page = await transport.page({ run: id });
    expect(page.runs[0]!.attempts[0]!.status).toBe("cancelled");
  });

  it("reports a request unknown until applied, then committed", async () => {
    const { transport } = setup();
    expect((await transport.status("q")).status).toBe("not_known");
    await transport.approve(".lapis/workflows/ok.yml");
    const id = await transport.start(".lapis/workflows/ok.yml");
    await transport.apply({
      version: 1,
      request_id: "q",
      command: { type: "cancel", run: id },
    });
    expect((await transport.status("q")).status).toBe("committed");
  });

  it("re-runs only the failed jobs when asked", async () => {
    const port = new MemoryWorkflows({
      files: {
        ".lapis/workflows/two.yml":
          "name: Two\non: [manual]\nactions:\n  - id: a\n    run: echo ok\n  - id: b\n    run: do fail\n",
      },
      stepDelayMs: 1,
    });
    ports.push(port);
    const transport = new PortWorkflowTransport(port);
    const page = await transport.page({ limit: 10 });
    const wf = page.workflows[0]!;
    await port.approve("Two", wf.approval!.fingerprint!);
    const first = await port.run("Two");
    await finish(port, first);
    expect((await port.runs())[0]!.status).toBe("failed");
    await transport.apply({
      version: 1,
      request_id: "r1",
      command: { type: "retry", run: first, expected: first, scope: "failed" },
    });
    const second = (await port.runs()).find((r) => r.id !== first)!;
    expect(second.id).not.toBe(first);
    await finish(port, second.id);
    const steps = (await port.evidence(second.id, 0)).evidence.flatMap((e) =>
      e.data.kind === "step" ? [e.data.step] : [],
    );
    expect(new Set(steps)).toEqual(new Set(["b"]));
  });

  it("refuses to re-run failed jobs when none failed", async () => {
    const { port, transport } = setup();
    const page = await transport.page({ limit: 10 });
    const ok = page.workflows.find((w) => w.definition.name === "Ok")!;
    await port.approve("Ok", ok.approval!.fingerprint!);
    const id = await port.run("Ok");
    await finish(port, id);
    await expect(
      transport.apply({
        version: 1,
        request_id: "r2",
        command: { type: "retry", run: id, expected: id, scope: "failed" },
      }),
    ).rejects.toThrow(/no failed jobs/i);
  });
});
