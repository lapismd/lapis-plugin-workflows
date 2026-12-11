/**
 * Shows a structured metadata filter as the SQL the host runs over its curated
 * read-only views (`notes`, `note_properties`, `note_tags`, `note_links`).
 * It seeds the SQL editor when an author switches from Filters to SQL; the
 * saved filter is not changed and the host remains the only evaluator.
 */
import type {
  MetadataFilterLine,
  MetadataFilterNode,
  MetadataFilters,
} from "./metadata-filters";

const quote = (v: string) => `'${v.replace(/'/g, "''")}'`;
const list = (v: string | string[]) => (Array.isArray(v) ? v : [v]);

const FILE_COLUMNS: Record<string, string> = {
  "file.name": "n.name",
  "file.path": "n.path",
  "file.ctime": "n.ctime",
  "file.mtime": "n.mtime",
};

const property = (column: string) =>
  `(SELECT p.text FROM note_properties p WHERE p.path = n.path AND p.name = ${quote(column.replace(/^note\./, ""))})`;

function text(column: string, o: string, v: string | string[]): string {
  const c = FILE_COLUMNS[column] ?? property(column);
  const one = quote(list(v)[0] ?? "");
  const like = (pattern: string) => `${c} LIKE ${quote(pattern)}`;
  const first = list(v)[0] ?? "";
  switch (o) {
    case "=":
      return `${c} = ${one}`;
    case "!=":
      return `${c} IS NOT ${one}`;
    case "<":
    case "<=":
    case ">":
    case ">=":
      return `${c} ${o} ${one}`;
    case "contains":
      return like(`%${first}%`);
    case "!contains":
      return `NOT (${like(`%${first}%`)})`;
    case "startsWith":
      return like(`${first}%`);
    case "endsWith":
      return like(`%${first}`);
    case "containsAnyOf":
      return `(${list(v)
        .map((x) => like(`%${x}%`))
        .join(" OR ")})`;
    case "containsAllOf":
      return `(${list(v)
        .map((x) => like(`%${x}%`))
        .join(" AND ")})`;
    case "isEmpty":
      return `(${c} IS NULL OR ${c} = '')`;
    case "!isEmpty":
      return `(${c} IS NOT NULL AND ${c} <> '')`;
  }
  return "1";
}

function line(l: MetadataFilterLine): string {
  const negate = l.op.startsWith("!") && l.column === "file";
  const o = negate ? l.op.slice(1) : l.op;
  let sql: string | undefined;
  if (l.column === "file") {
    const exists = (table: string, cond: string) =>
      `EXISTS (SELECT 1 FROM ${table} WHERE ${table}.path = n.path AND ${cond})`;
    if (o === "hasTag")
      sql = `(${list(l.value)
        .map((t) =>
          exists("note_tags", `note_tags.tag = ${quote(t.replace(/^#/, ""))}`),
        )
        .join(" OR ")})`;
    else if (o === "inFolder")
      sql = `(n.folder = ${quote(String(l.value))} OR n.folder LIKE ${quote(`${String(l.value)}/%`)})`;
    else if (o === "hasLink")
      sql = exists(
        "note_links",
        `note_links.target = ${quote(String(l.value))}`,
      );
    else if (o === "hasProperty")
      sql = exists(
        "note_properties",
        `note_properties.name = ${quote(String(l.value))}`,
      );
  }
  if (sql) return negate ? `NOT ${sql}` : sql;
  return text(l.column, l.op, l.value);
}

function node(n: MetadataFilterNode): string {
  if (typeof n === "string") return "1 /* formula not supported */";
  if ("column" in n) return line(n);
  return group(n);
}

function group(g: MetadataFilters): string {
  const [kind, nodes] = Object.entries(g)[0] as [string, MetadataFilterNode[]];
  const parts = nodes.map(node).filter(Boolean);
  if (!parts.length) return "1";
  if (kind === "not") return `NOT (${parts.join(" AND ")})`;
  return `(${parts.join(kind === "or" ? " OR " : " AND ")})`;
}

/** SQL equivalent of a filter, selecting the note path. */
export function filtersToSql(filters: MetadataFilters | undefined): string {
  const where = filters ? group(filters) : "1";
  return `SELECT n.path\nFROM notes n\nWHERE ${where}`;
}
