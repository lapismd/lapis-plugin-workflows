import { describe, expect, it, vi } from "vitest";
import type { NativeWorkflows } from "@lapis-notes/api/native-workflows";
import { NativeWorkflowsPort, type SourceStore } from "./native-workflows-port";
import { WorkflowsError } from "./port";

function store(files: Record<string, string> = {}): SourceStore & {
  files: Record<string, string>;
  dirs: string[];
} {
  const dirs: string[] = [];
  return {
    files,
    dirs,
    exists: async (p) => p in files || dirs.includes(p),
    read: async (p) => files[p]!,
    write: async (p, d) => void (files[p] = d),
    mkdir: async (p) => void dirs.push(p),
  };
}

describe("NativeWorkflowsPort", () => {
  it("passes commands through and unwraps replies", async () => {
    const call = vi.fn(async (c: { kind: string }) =>
      c.kind === "run"
        ? { kind: "started" as const, run_id: "r1" }
        : { kind: "done" as const },
    );
    const port = new NativeWorkflowsPort(
      { call } as unknown as NativeWorkflows,
      store(),
    );
    expect(await port.run("a")).toBe("r1");
    await port.cancel("r1");
    expect(call).toHaveBeenLastCalledWith({ kind: "cancel", run_id: "r1" });
  });

  it("rejects a mismatched reply and maps coded errors", async () => {
    const wrong = new NativeWorkflowsPort(
      { call: async () => ({ kind: "done" }) } as unknown as NativeWorkflows,
      store(),
    );
    await expect(wrong.list()).rejects.toBeInstanceOf(WorkflowsError);
    const busy = new NativeWorkflowsPort(
      {
        call: async () => {
          throw Object.assign(new Error("full"), { code: "busy" });
        },
      } as unknown as NativeWorkflows,
      store(),
    );
    await expect(busy.run("a")).rejects.toMatchObject({ code: "busy" });
  });

  it("refuses partial re-runs the engine cannot honour", async () => {
    const port = new NativeWorkflowsPort(
      { call: vi.fn() } as unknown as NativeWorkflows,
      store(),
    );
    await expect(port.run("a", { steps: ["x"] })).rejects.toMatchObject({
      code: "unsupported",
    });
  });

  it("confines sources to .lapis/workflows and creates the folder", async () => {
    const s = store();
    const port = new NativeWorkflowsPort(
      { call: vi.fn() } as unknown as NativeWorkflows,
      s,
    );
    await port.writeSource(".lapis/workflows/a.yml", "name: a");
    expect(s.dirs).toEqual([".lapis/workflows"]);
    expect(await port.readSource(".lapis/workflows/a.yml")).toBe("name: a");
    await expect(port.writeSource("notes/a.yml", "x")).rejects.toMatchObject({
      code: "invalid",
    });
    await expect(
      port.readSource(".lapis/workflows/../x.yml"),
    ).rejects.toMatchObject({ code: "invalid" });
  });

  it("previews criteria through criteria_preview", async () => {
    const call = vi.fn(async () => ({
      kind: "criteria_preview" as const,
      preview: { paths: ["a.md"], total: 3, truncated: true, sample: [] },
    }));
    const port = new NativeWorkflowsPort(
      { call } as unknown as NativeWorkflows,
      store(),
    );
    const filters = { and: [{ column: "status", op: "is_empty" }] } as never;
    expect(await port.preview({ filters }, 5)).toEqual({
      paths: ["a.md"],
      total: 3,
      truncated: true,
    });
    expect(call).toHaveBeenLastCalledWith({
      kind: "criteria_preview",
      criteria: { kind: "filters", filters },
      limit: 5,
    });
    await port.preview({ sql: " SELECT path FROM notes ", filters });
    expect(call).toHaveBeenLastCalledWith({
      kind: "criteria_preview",
      criteria: { kind: "sql", sql: "SELECT path FROM notes" },
      limit: undefined,
    });
  });

  it("rejects an empty preview and maps server validation errors", async () => {
    const bad = new NativeWorkflowsPort(
      {
        call: async () => {
          throw Object.assign(new Error("unknown column nope"), {
            code: "invalid_request",
          });
        },
      } as unknown as NativeWorkflows,
      store(),
    );
    await expect(bad.preview({})).rejects.toMatchObject({ code: "invalid" });
    await expect(bad.preview({ sql: "SELECT nope" })).rejects.toMatchObject({
      code: "invalid",
      message: "unknown column nope",
    });
  });

  it("lists the plugin triggers the host registered and never registers", async () => {
    const trigger = {
      plugin_id: "lapis-comments",
      id: "comments.added",
      title: "Comment added",
      source: { glob: ".lapis/comments/*.json" },
      rule: { kind: "array-item-added", path: "comments[]", key: "id" },
      payload: { threadId: { from: "$item.threadId", type: "string" } },
    };
    const call = vi.fn(async () => ({
      kind: "plugin_triggers" as const,
      triggers: [trigger],
    }));
    const port = new NativeWorkflowsPort(
      { call } as unknown as NativeWorkflows,
      store(),
    );
    expect(await port.pluginTriggers()).toEqual([trigger]);
    expect(call).toHaveBeenCalledTimes(1);
    expect(call).toHaveBeenCalledWith({ kind: "plugin_triggers" });
    const wrong = new NativeWorkflowsPort(
      { call: async () => ({ kind: "done" }) } as unknown as NativeWorkflows,
      store(),
    );
    await expect(wrong.pluginTriggers()).rejects.toBeInstanceOf(WorkflowsError);
  });
});
