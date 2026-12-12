import { describe, expect, it } from "vitest";
import {
  readDefinition,
  writeDefinition,
  initialDefinition,
  actionLabel,
  triggerLabel,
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
      {
        id: "a",
        uses: "command",
        run: "./go.sh",
        inputs: {},
        timeout_seconds: undefined,
      },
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

  it("writes a new metadata query without the default mode", () => {
    const def = readDefinition(
      "name: x\non: [manual]\nactions:\n  - id: a\n    run: x\n",
    );
    def.trigger = {
      on: "query",
      mode: "transition",
      filters: { and: [{ column: "file", op: "hasTag", value: ["task"] }] },
    };
    const out = writeDefinition(def, "name: x\n");
    expect(out).toContain("type: metadata");
    expect(out).not.toContain("mode:");
  });

  it("keeps a legacy bases query type as written", () => {
    const text =
      "name: x\non:\n  - query:\n      type: bases\n      filters: {and: []}\nactions:\n  - {id: a, run: x}\n";
    const def = readDefinition(text);
    expect(def.trigger.queryType).toBe("bases");
    expect(writeDefinition(def, text)).toContain("type: bases");
  });

  it("round trips note events, tags and per-note criteria", () => {
    const text = [
      "name: Tidy",
      "on:",
      "  - note:",
      "      events: [create, delete]",
      "      paths: [Inbox/**]",
      "      tags: [todo]",
      "      debounce: 5s",
      "      matches:",
      "        filters:",
      "          and:",
      "            - column: file",
      "              op: '!hasProperty'",
      "              value: status",
      "actions:",
      "  - {id: a, run: x}",
      "",
    ].join("\n");
    const def = readDefinition(text);
    expect(def.trigger).toMatchObject({
      on: "note",
      events: ["create", "delete"],
      paths: "Inbox/**",
      tags: "todo",
      matches: {
        filters: {
          and: [{ column: "file", op: "!hasProperty", value: "status" }],
        },
      },
    });
    def.trigger.events = ["rename"];
    const out = writeDefinition(def, text);
    expect(out).toContain("debounce: 5s");
    expect(readDefinition(out).trigger).toMatchObject({ events: ["rename"] });
  });

  it("writes SQL criteria and a SQL query without the structured filter", () => {
    const def = readDefinition(
      "name: x\non: [manual]\nactions:\n  - {id: a, run: x}\n",
    );
    def.trigger = {
      on: "note",
      events: ["modify"],
      matches: {
        sql: "SELECT path FROM notes",
        filters: { and: [] },
        source: "sql",
      },
    };
    let out = writeDefinition(def, "name: x\n");
    expect(out).toContain("sql: SELECT path FROM notes");
    expect(out).not.toContain("filters");
    def.trigger = {
      on: "query",
      queryType: "sql",
      sql: "SELECT path FROM notes",
      filters: { and: [] },
    };
    out = writeDefinition(def, "name: x\n");
    expect(readDefinition(out).trigger).toMatchObject({
      queryType: "sql",
      sql: "SELECT path FROM notes",
    });
    expect(out).not.toContain("filters");
  });

  it("round trips typed steps and keeps an unmodelled when list", () => {
    const text = [
      "name: x",
      "on: [manual]",
      "when:",
      "  - event.path startsWith 'Inbox/'",
      "actions:",
      "  - id: wait",
      "    uses: delay",
      "    with: {duration: 30s}",
      "  - id: hook",
      "    uses: webhook",
      "    with:",
      "      url: https://example.com/h",
      "      secret_ref: token",
      "  - id: meta",
      "    uses: set-metadata",
      "    with: {set: {status: reviewed}, remove: [draft], only_if_missing: true}",
      "",
    ].join("\n");
    const def = readDefinition(text);
    expect(def.actions.map((a) => a.uses)).toEqual([
      "delay",
      "webhook",
      "set-metadata",
    ]);
    expect(def.actions[2]!.inputs).toMatchObject({
      set: "status: reviewed",
      remove: "draft",
      only_if_missing: true,
    });
    def.actions[0]!.inputs.duration = "1m";
    const out = writeDefinition(def, text);
    expect(out).toContain("duration: 1m");
    expect(out).toContain("event.path startsWith");
    expect(out).toContain("secret_ref: token");
    expect(readDefinition(out).actions[2]!.inputs.set).toBe("status: reviewed");
  });

  it("drops the previous step keys when a step kind changes", () => {
    const text =
      "name: x\non: [manual]\nactions:\n  - id: a\n    run: echo hi\n    env: {A: b}\n";
    const def = readDefinition(text);
    def.actions[0] = {
      ...def.actions[0]!,
      uses: "delay",
      inputs: { duration: "10s" },
    };
    const out = writeDefinition(def, text);
    expect(out).not.toContain("run:");
    expect(out).toContain("uses: delay");
    expect(out).toContain("env:");
    def.actions[0] = { ...def.actions[0]!, uses: "command", run: "ls" };
    const back = writeDefinition(def, out);
    expect(back).not.toContain("uses:");
    expect(back).not.toContain("with:");
  });

  it("round trips a plugin trigger and keeps keys it does not model", () => {
    const text = [
      "name: x",
      "on:",
      "  - plugin:",
      "      trigger: comments.added",
      "      where: event.payload.authorId != 'me'",
      "      debounce: 2s",
      "  - manual",
      "actions:",
      "  - id: a",
      "    run: echo hi",
      "",
    ].join("\n");
    const def = readDefinition(text);
    expect(def.trigger).toMatchObject({
      on: "plugin",
      trigger: "comments.added",
      where: "event.payload.authorId != 'me'",
    });
    expect(triggerLabel(def.trigger)).toBe("Plugin event comments.added");
    def.trigger.trigger = "comments.resolved";
    def.trigger.where = "  ";
    const out = writeDefinition(def, text);
    expect(out).toContain("trigger: comments.resolved");
    expect(out).not.toContain("where:");
    expect(out).toContain("debounce: 2s");
    expect(out).toContain("- manual");
    expect(readDefinition(out).trigger.where).toBeUndefined();
  });

  it("writes a new plugin trigger from a manual one", () => {
    const text = "name: x\non: [manual]\nactions:\n  - id: a\n    run: ls\n";
    const def = readDefinition(text);
    def.trigger = { on: "plugin", trigger: "comments.added", where: "" };
    const out = writeDefinition(def, text);
    expect(out).toContain("plugin:");
    expect(readDefinition(out).trigger).toMatchObject({
      on: "plugin",
      trigger: "comments.added",
    });
  });

  it("round trips a plugin-action step with typed input and unknown keys", () => {
    const text = [
      "name: x",
      "on: [manual]",
      "actions:",
      "  - id: reply",
      "    uses: plugin-action",
      "    env: {A: b}",
      "    with:",
      "      action: comments.reply",
      "      input:",
      "        threadId: ${{ event.payload.threadId }}",
      "        count: 3",
      "        notify: true",
      "        legacy: kept",
      "      retry_hint: keep-me",
      "",
    ].join("\n");
    const def = readDefinition(text);
    const step = def.actions[0]!;
    expect(step.uses).toBe("plugin-action");
    expect(step.inputs.action).toBe("comments.reply");
    expect(step.inputs.input).toEqual({
      threadId: "${{ event.payload.threadId }}",
      count: 3,
      notify: true,
      legacy: "kept",
    });
    step.inputs.input = { ...step.inputs.input, count: 4 };
    delete step.inputs.input!.notify;
    const out = writeDefinition(def, text);
    expect(out).toContain("count: 4");
    expect(out).not.toContain("notify");
    expect(out).toContain("legacy: kept");
    expect(out).toContain("retry_hint: keep-me");
    expect(out).toContain("env:");
    expect(actionLabel(readDefinition(out).actions[0]!)).toBe(
      "Run comments.reply",
    );
  });

  it("removes plugin-action keys when the step type changes", () => {
    const text = [
      "name: x",
      "on: [manual]",
      "actions:",
      "  - id: a",
      "    uses: plugin-action",
      "    with: {action: comments.reply, input: {text: hi}}",
      "",
    ].join("\n");
    const def = readDefinition(text);
    def.actions[0] = {
      ...def.actions[0]!,
      uses: "delay",
      inputs: { duration: "10s" },
    };
    const out = writeDefinition(def, text);
    expect(out).toContain("duration: 10s");
    expect(out).not.toContain("comments.reply");
    expect(out).not.toContain("input");
  });

  it("reads the step-level plugin-action form and writes it for new steps", () => {
    const text = [
      "name: x",
      "on: [manual]",
      "actions:",
      "  - id: reply",
      "    plugin-action:",
      "      action: comments.reply",
      "      input: {text: hi}",
      "",
    ].join("\n");
    const def = readDefinition(text);
    expect(def.actions[0]!.uses).toBe("plugin-action");
    expect(def.actions[0]!.inputs.action).toBe("comments.reply");
    def.actions[0]!.inputs.input = { text: "bye" };
    const out = writeDefinition(def, text);
    expect(out).toContain("plugin-action:");
    expect(out).toContain("text: bye");
    expect(out).not.toContain("uses:");
    expect(out).not.toContain("with:");
  });

  it("leaves a legacy plugin-action step untouched until its inputs change", () => {
    const text = [
      "name: x",
      "on: [manual]",
      "actions:",
      "  - id: reply",
      "    uses: plugin-action",
      "    with: {action: comments.reply, input: {text: hi}}",
      "",
    ].join("\n");
    const same = writeDefinition(readDefinition(text), text);
    expect(same).toContain("uses: plugin-action");
    expect(same).toContain("with:");
    const def = readDefinition(text);
    def.actions[0]!.inputs.input = { text: "bye" };
    const migrated = writeDefinition(def, text);
    expect(migrated).toContain("plugin-action:");
    expect(migrated).not.toContain("uses:");
    expect(migrated).not.toContain("with:");
    expect(readDefinition(migrated).actions[0]!.inputs.input).toEqual({
      text: "bye",
    });
  });

  it("writes a new plugin-action step in the canonical form", () => {
    const def = readDefinition(
      "name: x\non: [manual]\nactions:\n  - id: a\n    run: echo\n",
    );
    def.actions[0] = {
      ...def.actions[0]!,
      uses: "plugin-action",
      inputs: { action: "comments.reply", input: { text: "hi" } },
    };
    const out = writeDefinition(
      def,
      "name: x\non: [manual]\nactions:\n  - id: a\n    run: echo\n",
    );
    expect(out).toContain("plugin-action:");
    expect(out).not.toContain("run:");
    expect(out).not.toContain("uses:");
  });
});
