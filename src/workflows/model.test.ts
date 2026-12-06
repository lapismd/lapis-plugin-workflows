import { describe, expect, it } from "vitest";
import {
  RUN_STATUSES,
  TRIGGER_KINDS,
  isTerminal,
  type RunStatus,
} from "./model";

describe("workflow model", () => {
  it("treats only finished states as terminal", () => {
    const terminal = RUN_STATUSES.filter(isTerminal);
    expect(terminal).toEqual(["completed", "failed", "cancelled", "skipped"]);
    expect(isTerminal("running" as RunStatus)).toBe(false);
  });

  it("lists the v1 triggers", () => {
    expect([...TRIGGER_KINDS]).toEqual(["manual", "schedule", "note", "query"]);
  });
});
