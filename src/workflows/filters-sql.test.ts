import { describe, expect, it } from "vitest";
import { filtersToSql } from "./filters-sql";

describe("filtersToSql", () => {
  it("selects every note without a filter", () => {
    expect(filtersToSql(undefined)).toBe(
      "SELECT n.path\nFROM notes n\nWHERE 1",
    );
  });

  it("turns tag, folder, property and text rows into SQL", () => {
    const sql = filtersToSql({
      and: [
        { column: "file", op: "hasTag", value: ["task"] },
        { column: "file", op: "!hasProperty", value: "status" },
        { column: "file", op: "inFolder", value: "Inbox" },
        { column: "due", op: "<", value: "2026-12-01" },
        { column: "file.name", op: "contains", value: "it's" },
      ],
    });
    expect(sql).toContain("note_tags.tag = 'task'");
    expect(sql).toContain("NOT EXISTS (SELECT 1 FROM note_properties");
    expect(sql).toContain("n.folder = 'Inbox'");
    expect(sql).toContain("p.name = 'due'");
    expect(sql).toContain("n.name LIKE '%it''s%'");
  });

  it("handles or and not groups", () => {
    const sql = filtersToSql({
      not: [{ or: [{ column: "file.name", op: "=", value: "a" }] }],
    });
    expect(sql).toContain("NOT (");
  });
});
