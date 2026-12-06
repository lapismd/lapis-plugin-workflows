import { describe, expect, it } from "vitest";
import {
  filterColumns,
  fromBuilderState,
  queryFields,
  readFilters,
  toBuilderState,
  type BasesFilters,
} from "./bases-filters";

const FILTERS: BasesFilters = {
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

  it("offers file, property and formula fields with Bases operators", () => {
    const fields = queryFields([{ id: "due", label: "due", type: "date" }]);
    expect(fields.map((f) => f.id)).toEqual(
      expect.arrayContaining(["file", "file.name", "due", "formula"]),
    );
    expect(
      fields.find((f) => f.id === "due")!.operators!.map((o) => o.id),
    ).toContain("<=");
  });

  it("reads only Bases filter groups from YAML", () => {
    expect(readFilters(FILTERS)).toEqual(FILTERS);
    expect(readFilters({ and: "x" })).toBeUndefined();
    expect(readFilters({ and: [], or: [] })).toBeUndefined();
    expect(readFilters("x")).toBeUndefined();
  });
});
