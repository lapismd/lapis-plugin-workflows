import { describe, expect, it } from "vitest";
import {
  CONDITION_ROOTS,
  conditionScope,
  foldCondition,
  payloadFields,
} from "./condition-scope";
import type { FormTrigger } from "./lapis-definition";

const payloads: Record<string, Record<string, { type: string }>> = {
  "comments.added": { threadId: { type: "string" }, count: { type: "number" } },
  "comments.resolved": { threadId: { type: "string" }, by: { type: "id" } },
};
const payloadOf = (id: string) => payloads[id];
const plugin = (trigger: string): FormTrigger => ({ on: "plugin", trigger });

describe("condition scope", () => {
  it("offers the event, run and vault names without steps", () => {
    const scope = conditionScope([{ on: "manual" }], payloadOf);
    expect(scope.map((n) => n.name)).toEqual(["event", "run", "vault"]);
    expect([...CONDITION_ROOTS]).not.toContain("steps");
    const event = scope.find((n) => n.name === "event")!;
    expect(event.children!.map((n) => n.name)).toEqual([
      "kind",
      "path",
      "payload",
    ]);
    expect(event.children!.find((n) => n.name === "payload")!.children).toBe(
      undefined,
    );
    expect(
      scope.find((n) => n.name === "run")!.children!.map((n) => n.name),
    ).toEqual(["started_at", "local_date"]);
  });

  it("lists the selected plugin trigger's payload with its types", () => {
    const fields = payloadFields([plugin("comments.added")], payloadOf);
    expect(fields).toEqual([
      { name: "threadId", type: "string" },
      { name: "count", type: "number" },
    ]);
  });

  it("merges payload names across triggers and drops unknown value types", () => {
    const fields = payloadFields(
      [plugin("comments.added"), plugin("comments.resolved"), plugin("gone")],
      payloadOf,
    );
    expect(fields.map((f) => f.name)).toEqual(["threadId", "count", "by"]);
    expect(fields.find((f) => f.name === "by")).not.toHaveProperty("type");
  });

  it("folds entries into one expression", () => {
    expect(foldCondition([])).toBeUndefined();
    expect(foldCondition([" a == 1 "])).toBe("a == 1");
    expect(foldCondition(["a == 1", "", "b == 2"])).toBe(
      "(a == 1) && (b == 2)",
    );
  });
});
