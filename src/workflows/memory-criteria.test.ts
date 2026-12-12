import { describe, expect, it } from "vitest";
import {
  previewCriteria,
  validateSql,
  type NoteFixture,
} from "./memory-criteria";

const NOTES: NoteFixture[] = [
  { path: "Inbox/a.md", tags: ["task"], properties: { status: "open" } },
  { path: "Inbox/b.md", tags: ["task"] },
  { path: "Projects/c.md", tags: ["project"], properties: { n: 3 } },
];

describe("previewCriteria", () => {
  it("filters notes by tag and missing property", () => {
    const r = previewCriteria(
      NOTES,
      {
        filters: {
          and: [
            { column: "file", op: "hasTag", value: ["task"] },
            { column: "file", op: "!hasProperty", value: "status" },
          ],
        },
      },
      10,
    );
    expect(r.paths).toEqual(["Inbox/b.md"]);
    expect(r.total).toBe(1);
  });

  it("limits the listed paths but reports the total", () => {
    const r = previewCriteria(NOTES, { filters: { and: [] } }, 1);
    expect(r.paths).toHaveLength(1);
    expect(r.total).toBe(3);
  });

  it("compares numbers and folders", () => {
    expect(
      previewCriteria(
        NOTES,
        { filters: { and: [{ column: "n", op: ">", value: "2" }] } },
        5,
      ).paths,
    ).toEqual(["Projects/c.md"]);
    expect(
      previewCriteria(
        NOTES,
        {
          filters: {
            and: [{ column: "file", op: "inFolder", value: "Inbox" }],
          },
        },
        5,
      ).total,
    ).toBe(2);
  });

  it("labels SQL results as sample data", () => {
    expect(
      previewCriteria(NOTES, { sql: "SELECT path FROM notes" }, 5).sample,
    ).toBe(true);
  });
});

describe("validateSql", () => {
  it("accepts one SELECT over the curated views", () => {
    expect(() =>
      validateSql(
        "SELECT n.path FROM notes n JOIN note_tags t ON t.path = n.path;",
      ),
    ).not.toThrow();
    expect(() =>
      validateSql("WITH x AS (SELECT path FROM notes) SELECT path FROM x"),
    ).not.toThrow();
  });

  it.each([
    ["", /Write a SELECT/],
    ["DROP TABLE notes", /Only SELECT/],
    ["SELECT 1; SELECT 2", /one statement/],
    ["SELECT path FROM files", /Unknown table files/],
    ["SELECT 1 FROM notes WHERE x IN (SELECT 1); PRAGMA x", /one statement/],
    [
      "SELECT path FROM notes UNION SELECT 1 FROM sqlite_master",
      /Unknown table sqlite_master/,
    ],
  ])("rejects %s", (sql, message) => {
    expect(() => validateSql(sql)).toThrow(message);
  });
});
