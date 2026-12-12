import { describe, expect, it } from "vitest";
import {
  filterColumns,
  fromBuilderState,
  hasFormula,
  normalizeBuilderState,
  queryFields,
  readFilters,
  toBuilderState,
  type MetadataFilters,
} from "./metadata-filters";

const FILTERS: MetadataFilters = {
  and: [
    { column: "due", op: "<", value: "2026-12-01" },
    { column: "file", op: "hasTag", value: ["task"] },
    {
      or: [
        { column: "status", op: "=", value: "open" },
        'file.name.contains("x")',
      ],
    },
  ],
};

describe("Bases filters", () => {
  it("keeps columns that are not in the property index", () => {
    const fields = queryFields([], filterColumns(FILTERS));
    expect(fields.map((f) => f.id)).toEqual(
      expect.arrayContaining(["due", "status"]),
    );
  });

  it("round-trips through the filter builder state", () => {
    expect(fromBuilderState(toBuilderState(FILTERS))).toEqual(FILTERS);
  });

  it("maps group keywords to match modes", () => {
    expect(toBuilderState({ not: [] }).root.match).toBe("none");
    expect(toBuilderState({ or: [] }).root.match).toBe("any");
    expect(toBuilderState({ and: [] }).root.match).toBe("all");
  });

  it("keeps formula strings as formula conditions", () => {
    const state = toBuilderState({ and: ["due < today()"] });
    const node = state.root.children[0]!;
    expect(node.kind === "condition" && node.field).toBe("formula");
    expect(fromBuilderState(state)).toEqual({ and: ["due < today()"] });
  });

  it("treats an empty builder as no filter", () => {
    expect(fromBuilderState(toBuilderState(undefined))).toBeUndefined();
  });

  it("offers file and property fields, and a formula field only when one is stored", () => {
    const fields = queryFields([{ id: "due", label: "due", type: "date" }]);
    expect(fields.map((f) => f.id)).toEqual(
      expect.arrayContaining(["file", "file.name", "due"]),
    );
    expect(fields.map((f) => f.id)).not.toContain("formula");
    expect(queryFields([], [], true).map((f) => f.id)).toContain("formula");
    expect(hasFormula({ and: ["due < today()"] })).toBe(true);
    expect(hasFormula(FILTERS)).toBe(true);
    expect(hasFormula({ and: [{ column: "due", op: "<", value: "x" }] })).toBe(
      false,
    );
    expect(
      fields.find((f) => f.id === "due")!.operators!.map((o) => o.id),
    ).toContain("<=");
  });

  it("reads only filter groups from YAML", () => {
    expect(readFilters(FILTERS)).toEqual(FILTERS);
    expect(readFilters({ and: "x" })).toBeUndefined();
    expect(readFilters({ and: [], or: [] })).toBeUndefined();
    expect(readFilters("x")).toBeUndefined();
  });
});

describe("normalizeBuilderState", () => {
  it("starts a row on the first operator its field offers", () => {
    const fields = queryFields([{ id: "due", label: "due", type: "date" }]);
    const state = toBuilderState({
      and: [{ column: "due", op: "contains", value: "x" }],
    });
    const out = normalizeBuilderState(state, fields);
    const row = out.root.children[0] as { operator: string };
    expect(row.operator).toBe("=");
  });
});
