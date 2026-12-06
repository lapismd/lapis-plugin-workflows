/**
 * Bases filters for query triggers. A workflow stores the same `Filters` model
 * a `.base` document does (nested `and` / `or` / `not` groups of
 * `{ column, op, value }` rows or formula strings), edited with the Design
 * Core filter builder. Evaluation belongs to the host; Bases must be enabled
 * for the trigger to fire.
 */
import {
  createFilterState,
  type FilterField,
  type FilterGroup,
  type FilterNode,
  type FilterOperator,
  type FilterType,
  type FilterValue,
  type StructuredFilterState,
} from "@lapismd/design-core/shadcn/filter-builder";

export type BasesFilterLine = {
  column: string;
  op: string;
  value: string | string[];
  custom?: string | null;
};
export type BasesFilters =
  | { and: BasesFilterNode[] }
  | { or: BasesFilterNode[] }
  | { not: BasesFilterNode[] };
export type BasesFilterNode = BasesFilters | BasesFilterLine | string;

/** A vault property offered to the filter builder. */
export type QueryProperty = {
  id: string;
  label: string;
  type: "text" | "number" | "checkbox" | "date" | "datetime" | "multitext";
};

/** What the host offers a query trigger; `null` means Bases is not enabled. */
export type QueryCapability = { properties: QueryProperty[] };

const op = (
  id: string,
  label: string,
  value: FilterOperator["value"] = "single",
): FilterOperator => ({ id, label, value });

const TEXT_OPERATORS = [
  op("=", "is"),
  op("!=", "is not"),
  op("contains", "contains"),
  op("!contains", "does not contain"),
  op("startsWith", "starts with"),
  op("endsWith", "ends with"),
  op("containsAnyOf", "contains any of", "multiple"),
  op("containsAllOf", "contains all of", "multiple"),
  op("isEmpty", "is empty", "none"),
  op("!isEmpty", "is not empty", "none"),
];
const NUMBER_OPERATORS = [
  op("=", "="),
  op("!=", "≠"),
  op("<", "<"),
  op("<=", "≤"),
  op(">", ">"),
  op(">=", "≥"),
  op("isEmpty", "is empty", "none"),
  op("!isEmpty", "is not empty", "none"),
];
const DATE_OPERATORS = [
  op("=", "on"),
  op("!=", "not on"),
  op("<", "before"),
  op("<=", "on or before"),
  op(">", "after"),
  op(">=", "on or after"),
  op("isEmpty", "is empty", "none"),
  op("!isEmpty", "is not empty", "none"),
];
const BOOLEAN_OPERATORS = [op("=", "is"), op("!=", "is not")];
const FILE_OPERATORS = [
  op("hasTag", "has tag", "multiple"),
  op("!hasTag", "does not have tag", "multiple"),
  op("inFolder", "in folder"),
  op("!inFolder", "is not in folder"),
  op("hasLink", "links to"),
  op("!hasLink", "does not link to"),
  op("hasProperty", "has property"),
  op("!hasProperty", "does not have property"),
];

/** The formula field holds a raw Bases expression that rows cannot express. */
export const FORMULA_FIELD = "formula";

const FILE_FIELDS: FilterField[] = [
  { id: "file", label: "File", type: "text", operators: FILE_OPERATORS },
  {
    id: "file.name",
    label: "File name",
    type: "text",
    operators: TEXT_OPERATORS,
  },
  {
    id: "file.path",
    label: "File path",
    type: "text",
    operators: TEXT_OPERATORS,
  },
  {
    id: "file.ctime",
    label: "Created",
    type: "datetime",
    operators: DATE_OPERATORS,
  },
  {
    id: "file.mtime",
    label: "Modified",
    type: "datetime",
    operators: DATE_OPERATORS,
  },
];

const TYPES: Record<QueryProperty["type"], [FilterType, FilterOperator[]]> = {
  text: ["text", TEXT_OPERATORS],
  multitext: ["text", TEXT_OPERATORS],
  number: ["number", NUMBER_OPERATORS],
  checkbox: ["boolean", BOOLEAN_OPERATORS],
  date: ["date", DATE_OPERATORS],
  datetime: ["datetime", DATE_OPERATORS],
};

/** Columns a filter already uses, so a property missing from the index stays. */
export function filterColumns(filters: BasesFilters | undefined): string[] {
  const columns = new Set<string>();
  const walk = (node: BasesFilterNode) => {
    if (typeof node === "string") return;
    if ("column" in node) {
      if (!node.custom && node.column) columns.add(node.column);
      return;
    }
    const key = "or" in node ? "or" : "not" in node ? "not" : "and";
    for (const child of (node as Record<string, BasesFilterNode[]>)[key] ?? [])
      walk(child);
  };
  if (filters) walk(filters);
  return [...columns];
}

export function queryFields(
  properties: readonly QueryProperty[],
  used: readonly string[] = [],
): FilterField[] {
  const known = new Set([
    ...FILE_FIELDS.map((f) => f.id),
    ...properties.map((p) => p.id),
  ]);
  const unknown = used
    .filter((id) => !known.has(id))
    .map((id): QueryProperty => ({ id, label: id, type: "text" }));
  return [
    ...FILE_FIELDS,
    ...[...properties, ...unknown].map((p): FilterField => {
      const [type, operators] = TYPES[p.type] ?? TYPES.text;
      return { id: p.id, label: p.label, type, operators };
    }),
    {
      id: FORMULA_FIELD,
      label: "Formula",
      type: "text",
      operators: [op("expr", "matches")],
    },
  ];
}

let counter = 0;
const nextId = () => `f${++counter}`;

const MATCH = { and: "all", or: "any", not: "none" } as const;
const KEY = { all: "and", any: "or", none: "not" } as const;

function groupKey(filters: BasesFilters): "and" | "or" | "not" {
  return "or" in filters ? "or" : "not" in filters ? "not" : "and";
}

const MULTIPLE = new Set([
  "hasTag",
  "!hasTag",
  "containsAnyOf",
  "containsAllOf",
  "!containsAnyOf",
  "!containsAllOf",
]);

/** The builder edits lists for these operators and one value for the rest. */
function valueOf(operator: string, value: string | string[]): FilterValue {
  if (MULTIPLE.has(operator))
    return Array.isArray(value) ? value : value ? [value] : [];
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function toNode(node: BasesFilterNode): FilterNode {
  if (typeof node === "string")
    return {
      id: nextId(),
      kind: "condition",
      field: FORMULA_FIELD,
      operator: "expr",
      value: node,
    };
  if ("column" in node) {
    if (node.custom)
      return {
        id: nextId(),
        kind: "condition",
        field: FORMULA_FIELD,
        operator: "expr",
        value: node.custom,
      };
    return {
      id: nextId(),
      kind: "condition",
      field: node.column,
      operator: node.op,
      value: valueOf(node.op, node.value),
    };
  }
  return toGroup(node);
}

function toGroup(filters: BasesFilters): FilterGroup {
  const key = groupKey(filters);
  const children = (filters as Record<string, BasesFilterNode[]>)[key] ?? [];
  return {
    id: nextId(),
    kind: "group",
    match: MATCH[key],
    children: children.map(toNode),
  };
}

/** A Bases filter as filter-builder state; an absent filter is empty. */
export function toBuilderState(
  filters: BasesFilters | undefined,
): StructuredFilterState {
  if (!filters) return createFilterState();
  return { root: toGroup(filters), types: {} };
}

function fromNode(node: FilterNode): BasesFilterNode {
  if (node.kind === "group") return fromGroup(node);
  if (node.field === FORMULA_FIELD) return String(node.value);
  return {
    column: node.field,
    op: node.operator,
    value: Array.isArray(node.value) ? node.value : String(node.value ?? ""),
  };
}

function fromGroup(group: FilterGroup): BasesFilters {
  return {
    [KEY[group.match]]: group.children.map(fromNode),
  } as BasesFilters;
}

/** The Bases `Filters` for builder state; `undefined` when nothing is set. */
export function fromBuilderState(
  state: StructuredFilterState,
): BasesFilters | undefined {
  if (!state.root.children.length) return undefined;
  return fromGroup(state.root);
}

/** Bases filters from parsed YAML, or `undefined` when the shape is not one. */
export function readFilters(value: unknown): BasesFilters | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const keys = Object.keys(value);
  if (keys.length !== 1 || !["and", "or", "not"].includes(keys[0]!))
    return undefined;
  return Array.isArray((value as Record<string, unknown>)[keys[0]!])
    ? (value as BasesFilters)
    : undefined;
}
