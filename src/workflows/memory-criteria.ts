/**
 * Criteria preview for the in-memory workflows port. It evaluates a metadata
 * filter over note fixtures and validates SQL the way the host will (one
 * read-only SELECT over the curated views). It is a demo of the contract, not
 * the host's evaluator.
 */
import type {
  MetadataFilterLine,
  MetadataFilterNode,
  MetadataFilters,
} from "./metadata-filters";
import { WorkflowsError, type CriteriaPreviewResult } from "./port";

export type NoteFixture = {
  path: string;
  tags?: string[];
  properties?: Record<string, string | number | boolean>;
  links?: string[];
  ctime?: string;
  mtime?: string;
};

export const SQL_VIEWS = [
  "notes",
  "note_properties",
  "note_tags",
  "note_links",
];

/** Rejects anything but one SELECT/WITH that reads only the curated views. */
export function validateSql(sql: string): void {
  const text = sql.trim().replace(/;+\s*$/, "");
  const bad = (m: string) => new WorkflowsError("invalid", m);
  if (!text) throw bad("Write a SELECT query");
  if (text.includes(";")) throw bad("Only one statement is allowed");
  if (!/^(select|with)\b/i.test(text))
    throw bad("Only SELECT queries are allowed");
  if (
    /\b(insert|update|delete|drop|alter|create|attach|detach|pragma|replace|vacuum)\b/i.test(
      text,
    )
  )
    throw bad("Queries are read-only");
  const names = [...text.matchAll(/\b(?:from|join)\s+([A-Za-z_][\w.]*)/gi)].map(
    (m) => m[1]!.toLowerCase(),
  );
  const ctes = [...text.matchAll(/\b([A-Za-z_]\w*)\s+as\s*\(/gi)].map((m) =>
    m[1]!.toLowerCase(),
  );
  const unknown = names.find(
    (n) => !SQL_VIEWS.includes(n) && !ctes.includes(n),
  );
  if (unknown)
    throw bad(`Unknown table ${unknown}. Use ${SQL_VIEWS.join(", ")}.`);
}

const asList = (v: string | string[]) => (Array.isArray(v) ? v : [v]);

function line(note: NoteFixture, l: MetadataFilterLine): boolean {
  const negate = l.op.startsWith("!");
  const op = negate ? l.op.slice(1) : l.op;
  const tags = (note.tags ?? []).map((t) => t.replace(/^#/, ""));
  const value = (): string | number | boolean | undefined => {
    if (l.column === "file.name")
      return note.path.split("/").pop()!.replace(/\.md$/, "");
    if (l.column === "file.path") return note.path;
    if (l.column === "file.ctime") return note.ctime;
    if (l.column === "file.mtime") return note.mtime;
    return note.properties?.[l.column];
  };
  let result: boolean;
  if (l.column === "file") {
    const folder = note.path.split("/").slice(0, -1).join("/");
    result =
      op === "hasTag"
        ? asList(l.value).some((t) => tags.includes(t.replace(/^#/, "")))
        : op === "inFolder"
          ? folder === l.value || folder.startsWith(`${String(l.value)}/`)
          : op === "hasLink"
            ? (note.links ?? []).includes(String(l.value))
            : op === "hasProperty"
              ? l.value !== undefined &&
                String(l.value) in (note.properties ?? {})
              : true;
    return negate ? !result : result;
  }
  const v = value();
  const text = String(v ?? "");
  const want = asList(l.value);
  const first = want[0] ?? "";
  const num = (x: unknown) => Number(x);
  switch (op) {
    case "=":
      result = text === first;
      break;
    case "<":
      result = typeof v === "number" ? v < num(first) : text < first;
      break;
    case "<=":
      result = typeof v === "number" ? v <= num(first) : text <= first;
      break;
    case ">":
      result = typeof v === "number" ? v > num(first) : text > first;
      break;
    case ">=":
      result = typeof v === "number" ? v >= num(first) : text >= first;
      break;
    case "contains":
      result = text.includes(first);
      break;
    case "startsWith":
      result = text.startsWith(first);
      break;
    case "endsWith":
      result = text.endsWith(first);
      break;
    case "containsAnyOf":
      result = want.some((w) => text.includes(w));
      break;
    case "containsAllOf":
      result = want.every((w) => text.includes(w));
      break;
    case "isEmpty":
      result = v === undefined || text === "";
      break;
    default:
      result = true;
  }
  return negate ? !result : result;
}

function node(note: NoteFixture, n: MetadataFilterNode): boolean {
  if (typeof n === "string") return true;
  if ("column" in n) return line(note, n);
  return group(note, n);
}

function group(note: NoteFixture, g: MetadataFilters): boolean {
  const [kind, nodes] = Object.entries(g)[0] as [string, MetadataFilterNode[]];
  const hits = nodes.map((n) => node(note, n));
  if (kind === "or") return hits.length === 0 || hits.some(Boolean);
  if (kind === "not") return !hits.some(Boolean);
  return hits.every(Boolean);
}

export function previewCriteria(
  notes: readonly NoteFixture[],
  query: { filters?: MetadataFilters; sql?: string },
  limit: number,
): CriteriaPreviewResult {
  if (query.sql !== undefined) {
    validateSql(query.sql);
    // The demo has no SQL engine; it reports the notes a plain SELECT would scan.
    return {
      paths: notes.slice(0, limit).map((n) => n.path),
      total: notes.length,
      sample: true,
    };
  }
  const hits = notes.filter((n) =>
    query.filters ? group(n, query.filters) : true,
  );
  return { paths: hits.slice(0, limit).map((n) => n.path), total: hits.length };
}
