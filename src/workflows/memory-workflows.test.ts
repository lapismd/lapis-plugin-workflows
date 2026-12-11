import { afterEach, describe, expect, it } from "vitest";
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

describe("typed steps and trigger bodies", () => {
  const TYPED = (url: string, paths = "Inbox/**") =>
    [
      "name: Typed",
      "on:",
      "  - note:",
      "      events: [create]",
      `      paths: [${paths}]`,
      "when:",
      "  - event.path startsWith 'Inbox/'",
      "actions:",
      "  - id: wait",
      "    uses: delay",
      "    with: {duration: 1s}",
      "  - id: hook",
      "    uses: webhook",
      `    with: {url: ${url}}`,
      "",
    ].join("\n");

  it("lists a workflow whose steps use delay and webhook", async () => {
    const port = memory({ ".lapis/workflows/t.yml": TYPED("https://a.test") });
    const [item] = await port.list();
    expect(item).toMatchObject({
      name: "Typed",
      triggers: ["note"],
      actions: 2,
    });
    expect(item!.problem).toBeUndefined();
  });

  it("changes the fingerprint when a step body, trigger body or condition changes", async () => {
    const fp = async (text: string) =>
      (await memory({ ".lapis/workflows/t.yml": text }).list())[0]!.fingerprint;
    const base = await fp(TYPED("https://a.test"));
    expect(await fp(TYPED("https://b.test"))).not.toBe(base);
    expect(await fp(TYPED("https://a.test", "Other/**"))).not.toBe(base);
    expect(
      await fp(TYPED("https://a.test").replace("Inbox/'", "Out/'")),
    ).not.toBe(base);
  });

  it("runs typed steps and logs what each would do", async () => {
    const port = memory({ ".lapis/workflows/t.yml": TYPED("https://a.test") });
    const [item] = await port.list();
    await port.approve(item!.name, item!.fingerprint!);
    const run = await settle(port, await port.run(item!.name));
    expect(run.status).toBe("completed");
    const page = await port.evidence(run.id, 0);
    const text = page.evidence
      .map((e) => (e.data.kind === "log" ? e.data.text : ""))
      .join("");
    expect(text).toContain("waiting 1s");
    expect(text).toContain("POST https://a.test");
  });
});
