import { describe, expect, it } from "vitest";
import {
  readDefinition,
  writeDefinition,
  initialDefinition,
} from "./lapis-definition";

const SRC = `name: Notify
on:
  - schedule: { cron: "0 9 * * *" }
  - manual
when:
  - "event.count >= 1"
actions:
  - id: a
    run: ./go.sh
    env: { TOKEN: x }
    retry: { max: 2 }
`;

describe("lapis definition form model", () => {
  it("reads the first trigger and action fields", () => {
    const def = readDefinition(SRC);
    expect(def.trigger).toMatchObject({ on: "schedule", cron: "0 9 * * *" });
    expect(def.actions).toEqual([
      { id: "a", run: "./go.sh", timeout_seconds: undefined },
    ]);
  });

  it("keeps fields the form does not model when writing", () => {
    const def = readDefinition(SRC);
    def.name = "Renamed";
    def.actions[0]!.run = "./other.sh";
    def.actions[0]!.timeout_seconds = 60;
    const out = writeDefinition(def, SRC);
    expect(out).toContain("name: Renamed");
    expect(out).toContain("event.count >= 1");
    expect(out).toContain("env:");
    expect(out).toContain("retry:");
    expect(out).toContain("- manual");
    expect(out).toContain("timeout: 60s");
    expect(readDefinition(out).actions[0]!.run).toBe("./other.sh");
  });

  it("writes a new definition and reads it back", () => {
    const def = { ...initialDefinition(), name: "Fresh" };
    const text = writeDefinition(def);
    expect(text).toContain("name: Fresh\n");
    expect(text).toContain("actions:\n  - id: step");
    expect(readDefinition(text)).toMatchObject({
      name: "Fresh",
      trigger: { on: "manual" },
    });
  });

  it("rejects duplicate ids and tolerates drafts", () => {
    expect(() =>
      readDefinition(
        "name: x\non: [manual]\nactions:\n- {id: a, run: x}\n- {id: a, run: y}\n",
      ),
    ).toThrow(/unique/);
    expect(readDefinition("name: \n", true).actions).toEqual([]);
  });

  it("reads and writes a Bases filter query trigger", () => {
    const text = [
      "name: Overdue",
      "on:",
      "  - query:",
      "      type: bases",
      "      filters:",
      "        and:",
      "          - column: due",
      "            op: <",
      '            value: "2026-12-01"',
      "      mode: threshold",
      "      threshold: 3",
      "      every: 5m",
      "actions:",
      "  - id: a",
      "    run: echo hi",
      "",
    ].join("\n");
    const def = readDefinition(text);
    expect(def.trigger).toMatchObject({
      on: "query",
      mode: "threshold",
      threshold: 3,
      every: "5m",
      filters: { and: [{ column: "due", op: "<", value: "2026-12-01" }] },
    });
    expect(readDefinition(writeDefinition(def, text)).trigger).toEqual(
      def.trigger,
    );
  });

  it("writes a new Bases query without the default mode", () => {
    const def = readDefinition(
      "name: x\non: [manual]\nactions:\n  - id: a\n    run: x\n",
    );
    def.trigger = {
      on: "query",
      mode: "transition",
      filters: { and: [{ column: "file", op: "hasTag", value: ["task"] }] },
    };
    const out = writeDefinition(def, "name: x\n");
    expect(out).toContain("type: bases");
    expect(out).not.toContain("mode:");
  });
});
